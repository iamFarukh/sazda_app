import { createQiblaTracker } from '../../src/utils/qiblaGuidance';

test('takes the shortest turn and keeps the dial continuous at north', () => {
  const step = createQiblaTracker(4);
  expect(step(358, 0, 0)).toMatchObject({
    status: 'right',
    degrees: 6,
    initial: true,
  });
  const throughNorth = step(1, 0, 90);
  expect(throughNorth.initial).toBe(false);
  expect(throughNorth.continuous).toBeGreaterThan(360);
  expect(throughNorth.continuous).toBeLessThanOrEqual(361);
  expect(step(11, 0, 190).status).toBe('left');
  for (let i = 1; i <= 72; i++) {
    const value = step((11 + i * 20) % 360, 0, 190 + i * 100);
    expect(value.continuous).toBeCloseTo(371 + i * 20, 0);
  }
});

test.each([-5, 5])(
  'confirms at %i degrees after a steady hold, with a small release margin',
  offset => {
    const step = createQiblaTracker(90);
    expect(step(90 + offset, 0, 0).status).toBe('hold');
    expect(step(90 + offset, 0, 299).status).toBe('hold');
    expect(step(90 + offset, 0, 300).status).toBe('aligned');
    expect(step(90 + offset * 1.2, 0, 400).status).toBe('aligned');
    expect(step(90 + offset * 1.4, 0, 500).status).not.toBe('aligned');
  },
);

test('a sweep through Qibla does not confirm or reuse a stale heading', () => {
  const step = createQiblaTracker(269);
  for (let i = 0; i <= 12; i++) {
    expect(step(263 + i, 0, 40 * i).status).not.toBe('aligned');
  }
  expect(step(269, 0, 700).status).toBe('hold');
  expect(step(269, 0, 1030).status).toBe('aligned');
  expect(step(269, 0, 2300).status).toBe('hold');
});

test('a magnetic spike keeps the dial still and a persistent new heading is reacquired', () => {
  const step = createQiblaTracker(0);
  step(30, 0, 0);
  expect(step(210, 0, 30)).toMatchObject({ status: 'left', continuous: 30 });
  expect(step(30, 0, 60).continuous).toBe(30);
  step(210, 0, 90);
  expect(step(210, 0, 220)).toMatchObject({
    status: 'right',
    continuous: 210,
    initial: true,
  });
});

test('avoids flipping between left and right when Qibla is behind the phone', () => {
  const step = createQiblaTracker(270);
  [90, 89, 91, 89, 94].forEach((h, i) =>
    expect(step(h, 0, i * 80).status).toBe('around'),
  );
  expect(step(105, 0, 420).status).toBe('right');
});

test('tilt or an unreliable sample cancels confirmation, even at zero error', () => {
  const step = createQiblaTracker(0);
  step(0, 0, 0);
  expect(step(0, 0, 320).status).toBe('aligned');
  expect(step(0, 1, 360).status).toBe('calibrate');
  expect(step(0, 2, 1000).status).toBe('flat');
  expect(step(0, 0, 1200).status).toBe('hold');
});

test('steady guidance avoids flickering near a rounding boundary', () => {
  const step = createQiblaTracker(90);
  expect(step(70.4, 0, 0).degrees).toBe(20);
  expect(step(70.55, 0, 100).degrees).toBe(20);
  expect(step(70.9, 0, 300).degrees).toBe(19);
});
