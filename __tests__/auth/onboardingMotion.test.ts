import {
  illuminatedPath,
  dragPage,
  moonPosition,
  ringPose,
  lastPage,
  phase,
  releasePage,
  welcomeLayout,
} from '../../src/screens/onboarding/journeyMotion';
import { useAppStore, selectShowOnboarding } from '../../src/store/appStore';
import { crescent, outerRim } from '../../src/components/atoms/sazdaMarkPaths';
import { mmkv } from '../../src/services/storage';

test('a slow drag follows distance and a flick commits at most one feature', () => {
  expect(releasePage(0, 0.43, 0)).toBe(0);
  expect(releasePage(0, 0.51, 0)).toBe(1);
  expect(releasePage(1, 1.14, 3)).toBe(2);
  expect(releasePage(2, 1.83, -4)).toBe(1);
  expect(releasePage(0, 2.1, 12)).toBe(1);
  expect(releasePage(0, -0.8, -2)).toBe(0);
  expect(releasePage(lastPage, lastPage + 0.8, 2)).toBe(lastPage);
});

test('an interrupted transition can be dragged back from its current position', () => {
  expect(releasePage(1.65, 1.42, -0.1)).toBe(1);
  expect(releasePage(1.35, 1.63, 0.1)).toBe(2);
});

test('a quick reversal never pulls a third page into the same gesture', () => {
  expect(dragPage(2.31, 1.58)).toBe(2);
  expect(releasePage(2.31, 1.58, -3)).toBe(2);
  expect(dragPage(1.7, 2.45)).toBe(2);
  expect(releasePage(1.7, 2.45, 3)).toBe(2);
  expect(releasePage(1.99, 2.7, 2)).toBe(3);
});

test('the logo lands within the sky and the morph has bounded endpoints', () => {
  for (const height of [568, 812, 1024]) {
    const { markY, skyHeight } = welcomeLayout(height, 48);
    expect(markY - 35).toBeGreaterThan(48);
    expect(markY + 105).toBeLessThan(skyHeight - 28);
  }
  expect(phase(-1, 0, 1)).toBe(0);
  expect(phase(0.5, 0, 1)).toBe(0.5);
  expect(phase(1.1, 0, 1)).toBe(1);
});

test.each(['skip', 'finish'] as const)(
  '%s keeps onboarding mounted until the reveal ends',
  kind => {
    const app = useAppStore.getState;
    useAppStore.setState(useAppStore.getInitialState());
    app().beginOnboardingExit(kind);
    expect(selectShowOnboarding(app())).toBe(true);
    expect(app().onboardingExit).toBe(kind);
    expect(mmkv.getString('sazda-app')).not.toContain('onboardingExit');
    app().completeOnboarding();
    expect(selectShowOnboarding(app())).toBe(false);
    app().replayOnboarding();
    expect(app().onboardingExit).toBeNull();
    expect(selectShowOnboarding(app())).toBe(true);
  },
);

test('the sun gradually takes the exact shape of the logo crescent', () => {
  const paths = Array.from({ length: 61 }, (_, i) =>
    illuminatedPath(1 + i / 60),
  );
  expect(new Set(paths).size).toBe(paths.length);
  expect(paths.every(d => d.startsWith(outerRim))).toBe(true);
  expect(paths[60]).toBe(crescent);
  expect(illuminatedPath(3)).toBe(crescent);
  expect(illuminatedPath(0)).toBe(paths[0]);
});

test.each([320, 412, 768])(
  'the moon follows a continuous path to the beads at width %i',
  width => {
    const position = (p: number) => moonPosition(p, width, 125, 305);
    expect(position(0).y).toBe(position(2).y);
    for (let i = 1; i <= 100; i++) {
      const prev = position(2 + (i - 1) / 100);
      const next = position(2 + i / 100);
      expect(next.x).toBeGreaterThanOrEqual(prev.x);
      expect(next.y).toBeGreaterThanOrEqual(prev.y);
      expect(next.x - prev.x).toBeLessThan(width / 100);
      expect(next.y - prev.y).toBeLessThan(3);
    }
    expect(position(3)).toEqual({ x: width / 2, y: 305 });
  },
);

test('compass and beads stay concentric without losing both outlines', () => {
  const scale = 0.85;
  for (let i = 0; i <= 100; i++) {
    const dial = ringPose(2 + i / 100, false, scale);
    const beads = ringPose(2 + i / 100, true, scale);
    expect(dial.scale * 108).toBeCloseTo(beads.scale * 93);
    expect(dial.translateY + scale * 5.5 * dial.scale).toBeCloseTo(
      beads.translateY - scale * 23.5 * beads.scale,
    );
    expect(dial.opacity + beads.opacity).toBeGreaterThanOrEqual(1);
  }
});
