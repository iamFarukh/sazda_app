import {
  headerClearance,
  clockMotion,
  landscapeOffset,
} from '../../src/screens/home/homeHeaderMotion';

const at = (y: number) => clockMotion(y, 67, false, false);

test('pulling to refresh leaves the prayer time at full size', () => {
  expect(at(-80)).toEqual(at(0));
  expect(at(0)).toEqual({ top: 67, translateY: 0, scale: 1, countdown: 1 });
});

test('the same clock continuously settles below the inset and retraces a reversed scroll', () => {
  const forward = Array.from({ length: 250 }, (_, y) => at(y));
  for (let y = 249; y > 0; y--) {
    const frame = at(y);
    expect(frame).toEqual(forward[y]);
    expect(frame.top).toBeCloseTo(67 + frame.translateY - y);
    expect(frame.scale).toBeGreaterThanOrEqual(0.52);
    expect(frame.scale).toBeLessThanOrEqual(forward[y - 1].scale);
    expect(frame.top).toBeLessThanOrEqual(forward[y - 1].top);
    expect(forward[y - 1].top - frame.top).toBeLessThan(1);
  }
  expect(at(120).countdown).toBe(0);
  expect(at(190)).toMatchObject({ top: 0, scale: 0.52 });
});

test('the clock stays readable and clear of the central finial even with large text', () => {
  for (const [header, label, time, art] of [
    [67, 17, 127, 224],
    [76, 21, 145, 195],
    [62, 17, 117, 182],
  ]) {
    const height = 50 + header + label + time + 38 + art * 0.84;
    for (let y = 0; y <= 380; y += 2) {
      const clock = clockMotion(y, header, art < 220, false);
      const bottom = 50 + clock.top + label + clock.scale * time;
      const shift = landscapeOffset(y, height, art, bottom, false);
      const spire = height - y - art * 0.86 + shift;
      expect(spire - bottom).toBeGreaterThan(10.99);
    }
  }
});

test('the schedule remains unobstructed as it reaches the system inset', () => {
  expect(headerClearance(220, false)).toBe(1);
  expect(headerClearance(142, false)).toBeCloseTo(0.5);
  expect(headerClearance(90, false)).toBe(0);
  expect(headerClearance(-5, false)).toBe(0);
});

test('reduced motion uses natural scrolling and skips intermediate scaling', () => {
  for (const y of [0, 80, 91, 113, 123, 165, 190]) {
    const frame = clockMotion(y, 67, false, true);
    expect([0.52, 1]).toContain(frame.scale);
    expect([0, 1]).toContain(frame.countdown);
    expect(frame.top).toBe(Math.max(0, 67 - y));
    expect([0, 1]).toContain(headerClearance(y, true));
  }
});
