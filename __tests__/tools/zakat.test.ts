import {
  estimateZakat,
  hasZakatTarget,
  cycleOverview,
  suggestCycleName,
  formatInrPaise,
  parsePaise,
  paiseInput,
  deriveCycle,
  paymentsForCycle,
  computeInsights,
  validDay,
  localDate,
  cycleError,
} from '../../src/features/zakat';
import { useZakatStore } from '../../src/store/zakatStore';
import { beginAccountSession } from '../../src/services/accountScope';
import {
  setZakatSyncUser,
  flushZakatCloudSync,
  pullAndMergeZakat,
} from '../../src/services/firebase/zakatCloudSync';
import {
  pushAllZakatForUser,
  removeZakatRecords,
  readZakat,
} from '../../src/services/firebase/zakatFirestore';

jest.mock('../../src/services/firebase/zakatFirestore', () => ({
  readZakat: jest.fn(),
  pushAllZakatForUser: jest.fn(async () => {}),
  removeZakatRecords: jest.fn(async () => {}),
}));

const state = useZakatStore.getState;
const start = {
  year: 2025,
  label: 'Sample',
  totalZakatPaise: 312501,
  startDateIso: '2025-01-01',
};
const payment = {
  amountPaise: 120055,
  paidAtIso: '2025-05-01',
  category: 'poor' as const,
};
const create = () => state().createCycle(start);
function add(cycleId: string, amountPaise = 120055) {
  const res = state().addPayment({ ...payment, cycleId, amountPaise });
  if (!res.ok) throw Error(res.error);
  return res.id;
}
const balance = (id: string) =>
  deriveCycle(state().cyclesById[id], Object.values(state().paymentsById));
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 1, 10, 0, 5));
  jest.clearAllMocks();
  useZakatStore.setState(useZakatStore.getInitialState(), true);
  beginAccountSession('sample');
  setZakatSyncUser('sample');
});
afterEach(() => {
  beginAccountSession(null);
  setZakatSyncUser(null);
  jest.useRealTimers();
});

test.each([
  '',
  '.',
  '-1',
  '200abc',
  '0.009',
  '3.4.5',
  '1,2',
  '1e9',
  '99₹2',
  '99999999999999999',
])('rejects malformed or unsafe amount %s', value => {
  expect(parsePaise(value)).toBeNull();
});
test('INR input and edits round trip exactly to paise', () => {
  expect(formatInrPaise(12500040)).toBe('₹1,25,000.40');
  expect(parsePaise('₹ 1,25,000.40')).toBe(12500040);
  expect(parsePaise('.50')).toBe(50);
  for (const value of [0, 1, 19, 901, 123456, Number.MAX_SAFE_INTEGER]) {
    expect(parsePaise(paiseInput(value))).toBe(value);
    expect(parsePaise(formatInrPaise(value))).toBe(value);
  }
});
test('nisab uses net assets after deductions, includes the exact threshold, rounds once and never goes negative', () => {
  expect(estimateZakat([9500, 600], 100, 10000)).toEqual({
    gross: 10100,
    net: 10000,
    due: 250,
    below: false,
  });
  expect(estimateZakat([9999], 0, 10000)?.due).toBe(0);
  expect(estimateZakat([501], 502, null)?.net).toBe(0);
  expect(estimateZakat([12500040], 0, null)?.due).toBe(312501);
  expect(estimateZakat([10, 10], 0, null)?.due).toBe(1);
  expect(estimateZakat([Number.MAX_SAFE_INTEGER, 1], 0, null)).toBeNull();
});
test('date validation uses the local calendar and rejects future records and reversed cycles', () => {
  expect(localDate()).toBe('2026-02-10');
  expect(validDay('2024-02-29')).toBe(true);
  expect(validDay('2025-02-29')).toBe(false);
  expect(cycleError({ ...start, endDateIso: '2024-01-01' })).toBeTruthy();
  const cycleId = create();
  expect(
    state().addPayment({ ...payment, cycleId, paidAtIso: '2026-02-11' }).ok,
  ).toBe(false);
  expect(state().addPayment({ ...payment, cycleId, amountPaise: 0 }).ok).toBe(
    false,
  );
  expect(state().createCycle({ ...start, totalZakatPaise: NaN })).toBe('');
});
test('cycle selection, editing, archiving, restoring and deleting never transfer payments', async () => {
  const a = create(),
    p = add(a),
    b = create();
  add(b, 20000);
  expect(state().activeCycleId).toBe(b);
  expect(balance(a)).toMatchObject({
    paidPaise: 120055,
    remainingPaise: 192446,
  });
  state().updateCycle(a, { totalZakatPaise: 100000 });
  expect(balance(a)).toMatchObject({
    paidPaise: 120055,
    remainingPaise: 0,
    overpayPaise: 20055,
    progress01: 1,
  });
  state().updateCycle(b, { archived: true });
  expect(state().activeCycleId).toBe(a);
  state().setActiveCycle(b);
  expect(state().activeCycleId).toBe(a);
  expect(state().addPayment({ ...payment, cycleId: b }).ok).toBe(false);
  state().updateCycle(a, { archived: true });
  expect(state().activeCycleId).toBeNull();
  expect(state().updatePayment(p, { amountPaise: 9000 }).ok).toBe(false);
  state().updateCycle(a, { archived: false });
  expect(state().activeCycleId).toBe(a);
  state().updatePayment(p, { amountPaise: 80050, note: ' edit ' });
  expect(balance(a).remainingPaise).toBe(19950);
  expect(state().paymentsById[p].note).toBe('edit');
  await state().deleteCycle(a, 'sample');
  expect(state().paymentsById[p]).toBeUndefined();
  expect(balance(b).paidPaise).toBe(20000);
  expect(state().activeCycleId).toBeNull();
});
test('payments before assessment do not mean 100% paid or overpaid', () => {
  const id = state().createCycle({ ...start, totalZakatPaise: 0 });
  add(id);
  expect(balance(id)).toMatchObject({
    paidPaise: 120055,
    progress01: 0,
    overpayPaise: 0,
  });
});
test('history and insights report only the selected cycle, in local month order', () => {
  const id = create();
  const old = add(id, 350),
    latest = add(id, 200);
  state().updatePayment(latest, { category: 'other', paidAtIso: '2025-06-01' });
  add(create(), 999);
  const payments = paymentsForCycle(state().paymentsById, id);
  expect(payments.map(p => p.id)).toEqual([latest, old]);
  expect(computeInsights(payments)).toMatchObject({
    paymentCount: 2,
    byMonth: { '2025-05': 350, '2025-06': 200 },
    largestPayment: { id: old },
  });
});
test('failed offline deletes stay queued, a stale pull cannot resurrect records, selection does not reupload everything', async () => {
  const id = create(),
    p = add(id);
  const old = state().paymentsById[p];
  await flushZakatCloudSync();
  expect(state().dirty).toEqual({});
  state().setActiveCycle(id);
  await flushZakatCloudSync();
  expect(pushAllZakatForUser).toHaveBeenCalledTimes(1);
  await state().deletePayment(p, 'sample');
  jest.mocked(removeZakatRecords).mockRejectedValueOnce(new Error('offline'));
  await flushZakatCloudSync();
  expect(state().dirty[p]).toBe('payment');
  state().mergeFromRemote([], [old]);
  expect(state().paymentsById[p]).toBeUndefined();
  await flushZakatCloudSync();
  expect(state().dirty).toEqual({});
  expect(removeZakatRecords).toHaveBeenCalledTimes(2);
});
test('pending writes cannot be acknowledged over newer local edits', async () => {
  const id = create();
  const uploading = flushZakatCloudSync();
  state().updateCycle(id, { totalZakatPaise: 500 });
  await uploading;
  expect(state().dirty[id]).toBe('cycle');
});
test('remote cycle deletion takes precedence and a late fetch cannot cross accounts', async () => {
  const id = create(),
    p = add(id);
  const cycle = state().cyclesById[id];
  state().mergeFromRemote([cycle], [], { [id]: 'cycle' });
  expect(state().paymentsById[p]).toBeUndefined();
  expect(state().cyclesById[id]).toBeUndefined();
  jest.mocked(readZakat).mockResolvedValueOnce({
    cycles: [{ ...cycle, id: 'another' }],
    payments: [],
    removed: {},
  });
  const pulling = pullAndMergeZakat('sample', true);
  beginAccountSession('different');
  await pulling;
  expect(state().cyclesById.another).toBeUndefined();
});

test('open balances are summed per cycle without offsetting other years or including archived cycles', () => {
  const a = state().createCycle({
    ...start,
    label: 'Zakat 2026',
    totalZakatPaise: 100,
  });
  const b = state().createCycle({
    ...start,
    label: 'Zakat 2026 (2)',
    totalZakatPaise: 800,
  });
  const old = create();
  state().updateCycle(old, { archived: true });
  state().createCycle({ ...start, totalZakatPaise: 0 });
  add(a, 600);
  add(b, 100);
  expect(suggestCycleName(state().cyclesById, 2026)).toBe('Zakat 2026 (3)');
  expect(
    cycleOverview(Object.values(state().cyclesById), state().paymentsById),
  ).toMatchObject({ remaining: 700, unset: 1 });
});

test('a zero assessment keeps its nisab when reopened and is distinct from a blank manual target', () => {
  const id = state().createCycle({
    ...start,
    totalZakatPaise: 0,
    zakatableWealthPaise: 100000,
    nisabPaise: 200000,
    targetSet: true,
  });
  const entry = state().cyclesById[id];
  expect(hasZakatTarget(entry)).toBe(true);
  expect(
    estimateZakat([entry.zakatableWealthPaise!], 0, entry.nisabPaise!)?.due,
  ).toBe(0);
  state().updateCycle(id, { targetSet: false });
  expect(hasZakatTarget(state().cyclesById[id])).toBe(false);
});
