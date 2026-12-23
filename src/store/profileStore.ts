import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '../services/storage';

export const DEFAULT_GUEST_TAGLINE = 'Journeying towards Taqwa';
export const DEFAULT_FEATURED_DUA =
  'O Allah, I ask You for knowledge that is of benefit, a good provision, and deeds that will be accepted.';

type ProfileState = {
  displayName: string;
  /** Google / Firestore avatar URL when signed in. */
  photoURL: string | null;
  tagline: string;
  /** Quote shown on profile “My Duas” card. */
  featuredDua: string;
  setDisplayName: (v: string) => void;
  setPhotoURL: (v: string | null) => void;
  setTagline: (v: string) => void;
  setFeaturedDua: (v: string) => void;
  /** Merge fields from Firebase sync (only defined keys apply). */
  applyRemoteSync: (patch: {
    displayName?: string;
    photoURL?: string | null;
    tagline?: string;
    featuredDua?: string;
  }) => void;
};

const guestBaseline = (): Pick<
  ProfileState,
  'displayName' | 'photoURL' | 'tagline' | 'featuredDua'
> => ({
  displayName: 'Guest',
  photoURL: null,
  tagline: DEFAULT_GUEST_TAGLINE,
  featuredDua: DEFAULT_FEATURED_DUA,
});

export const useProfileStore = create<ProfileState>()(
  persist(
    set => ({
      ...guestBaseline(),

      setDisplayName: v => set({ displayName: v.trim() || 'Guest' }),
      setPhotoURL: v => set({ photoURL: v }),
      setTagline: v => set({ tagline: v }),
      setFeaturedDua: v => set({ featuredDua: v }),

      applyRemoteSync: patch =>
        set(s => ({
          displayName:
            patch.displayName !== undefined
              ? patch.displayName.trim() || 'Guest'
              : s.displayName,
          photoURL: patch.photoURL !== undefined ? patch.photoURL : s.photoURL,
          tagline: patch.tagline !== undefined ? patch.tagline : s.tagline,
          featuredDua:
            patch.featuredDua !== undefined ? patch.featuredDua : s.featuredDua,
        })),
    }),
    {
      name: 'sazda-profile',
      storage: zustandStorage,
      partialize: s => ({
        displayName: s.displayName,
        photoURL: s.photoURL,
        tagline: s.tagline,
        featuredDua: s.featuredDua,
      }),
    },
  ),
);
