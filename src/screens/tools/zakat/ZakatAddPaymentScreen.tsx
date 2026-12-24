import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Check, Trash2 } from 'lucide-react-native';
import { useZakatStore } from '../../../store/zakatStore';
import { useAuthStore } from '../../../store/authStore';
import { AppAlert } from '../../../components/organisms/AppAlert/AppAlert';
import { hapticSuccess } from '../../../utils/appHaptics';
import type { ToolsStackParamList } from '../../../navigation/types';
import {
  formatInrPaise,
  parsePaise,
  paiseInput,
  PAYMENT_CATEGORY_LABEL,
  PAYMENT_CATEGORIES,
  paymentError,
  hasZakatTarget,
  localDate,
  prettyDate,
  type ZakatPaymentCategory,
} from '../../../features/zakat';
import {
  Button,
  Choice,
  Field,
  Label,
  Money,
  Missing,
  Page,
  z,
  useNav,
  useLedger,
  useActiveCycle,
  useHomeTheme,
} from './ZakatUI';
import { DateField } from './DateField';

export function ZakatAddPaymentScreen() {
  const nav = useNav();
  const params =
    useRoute<RouteProp<ToolsStackParamList, 'ZakatAddPayment'>>().params;
  const active = useActiveCycle();
  const id = useRef(params?.cycleId ?? active?.id).current;
  const { cycle, balance } = useLedger(id);
  const uid = useAuthStore(st => st.firebaseUser?.uid ?? null);
  const paymentId = params?.paymentId;
  const existing = useZakatStore(s =>
    paymentId ? s.paymentsById[paymentId] : undefined,
  );
  const original = useRef(existing).current;
  const [raw, setRaw] = useState(
    original ? paiseInput(original.amountPaise) : '',
  );
  const [date, setDate] = useState(original?.paidAtIso ?? localDate());
  const [category, setCategory] = useState<ZakatPaymentCategory | undefined>(
    original?.category,
  );
  const [note, setNote] = useState(original?.note ?? '');
  const [error, setError] = useState('');
  const saved = useRef(false);
  const c = useHomeTheme();
  const title = paymentId ? 'Edit payment' : 'Record payment';
  if (
    !cycle ||
    !id ||
    !balance ||
    cycle.archived ||
    (paymentId && (!existing || existing.cycleId !== id))
  )
    return <Missing title={title} />;
  const target = cycle.totalZakatPaise;
  const assessed = hasZakatTarget(cycle);
  const available = target - balance.paidPaise + (original?.amountPaise ?? 0);
  const amount = parsePaise(raw);
  const after = available - (amount ?? 0);
  const outside =
    date < cycle.startDateIso ||
    (!!cycle.endDateIso && date > cycle.endDateIso);
  function current() {
    const state = useZakatStore.getState();
    if (saved.current) return false;
    if (
      !id ||
      !state.cyclesById[id] ||
      state.cyclesById[id].archived ||
      (paymentId &&
        (!original ||
          state.paymentsById[paymentId]?.updatedAtMs !== original.updatedAtMs))
    ) {
      AppAlert.show(
        'Record changed',
        'Reopen the payment to see the latest version.',
      );
      return false;
    }
    return true;
  }
  function save() {
    if (!cycle || !current()) return;
    if (!amount)
      return setError(
        'Enter an amount greater than zero, with up to two decimal places.',
      );
    if (!category) return setError('Choose who received this payment.');
    const input = {
      cycleId: cycle.id,
      amountPaise: amount,
      category,
      paidAtIso: date,
      note,
    };
    const issue = paymentError(cycle, input);
    if (issue) return setError(issue);
    const commit = () => {
      if (!current()) return;
      const state = useZakatStore.getState();
      const result = paymentId
        ? state.updatePayment(paymentId, input)
        : state.addPayment(input);
      if (!result.ok) return setError(result.error);
      saved.current = true;
      hapticSuccess();
      nav.goBack();
    };
    const warnings = [];
    if (assessed && after < 0)
      warnings.push(
        'Payments will exceed this target by ' + formatInrPaise(-after) + '.',
      );
    if (outside) warnings.push('The payment date is outside this cycle.');
    if (warnings.length)
      AppAlert.show(
        'Record in ' + cycle.label + '?',
        warnings.join(' '),
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save record', onPress: commit },
        ],
        { variant: 'info' },
      );
    else commit();
  }
  function remove() {
    if (!original) return;
    AppAlert.show(
      'Delete payment?',
      formatInrPaise(original.amountPaise) +
        ' on ' +
        prettyDate(original.paidAtIso) +
        ' will be removed and the balance recalculated.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (!current()) return;
            saved.current = true;
            useZakatStore.getState().deletePayment(original.id, uid);
            nav.goBack();
          },
        },
      ],
      { variant: 'destructive' },
    );
  }
  return (
    <Page
      title={title}
      hero={
        <View style={z.tight}>
          <Text style={z.kicker}>{cycle.label}</Text>
          <Money
            hero
            amount={assessed ? balance.remainingPaise : balance.paidPaise}
          />
          <Text style={z.detail}>
            {assessed
              ? 'Current balance to pay'
              : 'Recorded so far · No target yet'}
          </Text>
        </View>
      }
    >
      <Field
        label="Amount paid"
        money
        value={raw}
        onChangeText={v => {
          setRaw(v);
          setError('');
        }}
      />
      {available > 0 && (
        <View style={z.choices}>
          <Choice
            label={
              (original ? 'Replace with ' : 'Full balance · ') +
              formatInrPaise(available)
            }
            selected={amount === available}
            onPress={() => {
              setRaw(paiseInput(available));
              setError('');
            }}
          />
        </View>
      )}
      <DateField
        pastOnly
        value={date}
        label="Payment date"
        change={value => {
          setDate(value);
          setError('');
        }}
      />
      <View style={z.group}>
        <Label>Recipient category</Label>
        <View style={z.choices}>
          {PAYMENT_CATEGORIES.map(key => (
            <Choice
              key={key}
              label={PAYMENT_CATEGORY_LABEL[key]}
              selected={category === key}
              onPress={() => {
                setCategory(key);
                setError('');
              }}
            />
          ))}
        </View>
        <Label muted>
          Categories are for your records. Check the recipient’s eligibility
          separately.
        </Label>
      </View>
      <Field
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Name or reference"
        maxLength={500}
        multiline
      />
      {assessed && !!amount && (
        <View
          style={[
            z.card,
            z.line,
            { backgroundColor: after < 0 ? c.ivory : c.soft },
          ]}
        >
          <Label>{after < 0 ? 'Above target' : 'Remaining after saving'}</Label>
          <Money amount={Math.abs(after)} />
        </View>
      )}
      {!!error && <Label>{error}</Label>}
      <Button
        icon={Check}
        label={paymentId ? 'Save changes' : 'Save payment record'}
        onPress={save}
      />
      {original && (
        <Button danger icon={Trash2} label="Delete payment" onPress={remove} />
      )}
    </Page>
  );
}
