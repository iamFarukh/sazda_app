import RNFS from 'react-native-fs';
import { sumDirectoryBytes } from '../../src/services/offlineQuran/fsUtils';

jest.mock('react-native-fs', () => ({
  exists: jest.fn(async (path: string) => path !== '/missing'),
  stat: jest.fn(async () => ({ isFile: () => false })),
  readDir: jest.fn(async (path: string) =>
    path === '/quran'
      ? [
          { path: '/quran/1', isDirectory: () => true, size: 4096 },
          { path: '/quran/index', isDirectory: () => false, size: 100 },
        ]
      : Array.from({ length: 114 }, (_, i) => ({
          path: path + '/' + i,
          isDirectory: () => false,
          size: 20,
        })),
  ),
}));

test('storage scans count nested files without native calls per file', async () => {
  expect(await sumDirectoryBytes('/quran')).toBe(100 + 114 * 20);
  expect(RNFS.stat).toHaveBeenCalledTimes(2);
  expect(RNFS.exists).toHaveBeenCalledTimes(2);
  expect(RNFS.readDir).toHaveBeenCalledTimes(2);
});

test('missing offline storage is empty on first launch', async () => {
  expect(await sumDirectoryBytes('/missing')).toBe(0);
});
