import type { MushafTheme } from '../mushaf/mushafTheme';

// Keep the library's paper and ink in the reader even when the user chooses
// a reading theme independently of the app appearance.
const palettes = {
  light: {
    paper: '#FBF8F0',
    ink: '#103E35',
    body: '#344C46',
    muted: '#596D67',
    accent: '#076551',
    soft: '#E0F2E9',
    line: '#DDE6DC',
    gold: '#8C5B1C',
    ivory: '#FCF0D8',
    trim: '#D8B87C',
  },
  sepia: {
    paper: '#F4E9D1',
    ink: '#392719',
    body: '#513D29',
    muted: '#705D45',
    accent: '#684619',
    soft: '#EADBBE',
    line: '#DECDAB',
    gold: '#775018',
    ivory: '#F5E2BC',
    trim: '#C49F63',
  },
  dark: {
    paper: '#071713',
    ink: '#EEFAF2',
    body: '#CFDED6',
    muted: '#ADC3BA',
    accent: '#98E0C4',
    soft: '#163A32',
    line: '#253D35',
    gold: '#F5CE82',
    ivory: '#302919',
    trim: '#927546',
  },
};

export type SurahReaderColors = typeof palettes.light;

export function getSurahReaderColors(theme: MushafTheme): SurahReaderColors {
  return palettes[theme];
}
