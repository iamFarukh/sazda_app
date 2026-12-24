// Fast feedback for direct touches, a longer settle for the landscape.
export const motion = {
  press: 100,
  settle: { duration: 350, dampingRatio: 0.83 },
  soft: [0.22, 1, 0.36, 1] as const,
  entrance: [0.2, 0.8, 0.2, 1] as const,
  reveal: [0.5, 0, 0.2, 1] as const,
  sky: 950,
  paper: {
    transitionProperty: 'backgroundColor' as const,
    transitionDuration: 420,
  },
  // Tab scenes and the dock change surface together.
  tab: 230,
};
