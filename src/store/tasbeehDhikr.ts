export type DhikrId =
  | 'subhan'
  | 'hamd'
  | 'takbir'
  | 'tahlil'
  | 'istighfar'
  | 'bihamdihi'
  | 'azim'
  | 'hawqala'
  | 'salawat'
  | 'hasbuna'
  | 'yunus';

export type Dhikr = {
  id: DhikrId;
  arabic: string;
  title: string;
  meaning: string;
};

export const DHIKR_LIST: Dhikr[] = [
  {
    id: 'subhan',
    arabic: 'سُبْحَانَ اللَّهِ',
    title: 'SubhanAllah',
    meaning: 'Glory be to Allah',
  },
  {
    id: 'hamd',
    arabic: 'الْحَمْدُ لِلَّهِ',
    title: 'Alhamdulillah',
    meaning: 'All praise is due to Allah',
  },
  {
    id: 'takbir',
    arabic: 'اللَّهُ أَكْبَرُ',
    title: 'Allahu Akbar',
    meaning: 'Allah is the Greatest',
  },
  {
    id: 'tahlil',
    arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
    title: 'La ilaha illallah',
    meaning: 'There is no god but Allah',
  },
  {
    id: 'istighfar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    title: 'Astaghfirullah',
    meaning: 'I seek forgiveness from Allah',
  },
  {
    id: 'bihamdihi',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    title: 'SubhanAllahi wa bihamdihi',
    meaning: 'Glory and praise be to Allah',
  },
  {
    id: 'azim',
    arabic: 'سُبْحَانَ اللَّهِ الْعَظِيمِ',
    title: 'SubhanAllahil Azim',
    meaning: 'Glory be to Allah, the Magnificent',
  },
  {
    id: 'hawqala',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    title: 'La hawla wa la quwwata illa billah',
    meaning: 'There is no power or strength except through Allah',
  },
  {
    id: 'salawat',
    arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ',
    title: 'Allahumma salli ala Muhammad',
    meaning: 'O Allah, send blessings upon Muhammad',
  },
  {
    id: 'hasbuna',
    arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
    title: 'Hasbunallahu wa ni‘mal wakil',
    meaning: 'Allah is sufficient for us, and He is the best Guardian',
  },
  {
    id: 'yunus',
    arabic: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    title: 'Dua of Yunus',
    meaning:
      'There is no god but You. Glory be to You. I have been among the wrongdoers',
  },
];

export const DHIKR_BY_ID = Object.fromEntries(
  DHIKR_LIST.map(d => [d.id, d]),
) as Record<DhikrId, Dhikr>;
