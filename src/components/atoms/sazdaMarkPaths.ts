// Shared 100 × 100 artwork for the static mark and its animated outline.
export const outerRim =
  'M56 10C30 6 10 26 10 50C10 73 29 91 51 91C70 91 86 79 91 60';
export const innerRim = [
  85, 66, 76, 70, 66, 70, 48, 70, 34, 56, 34, 39, 34, 26, 43, 15, 56, 10,
];
export const crescent = outerRim + 'C' + innerRim.join(' ') + 'Z';
export const stars =
  'M67 12L72 24L84 29L72 34L67 46L62 34L50 29L62 24ZM85 41L87 46L92 48L87 50L85 55L83 50L78 48L83 46Z';
