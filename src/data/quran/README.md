# Offline reader texts

Each part maps a surah number to its ayahs in order. Array index zero is ayah 1. The fields are Uthmani Arabic, original Urdu Kanzul Iman by Imam Ahmad Raza Khan, and an **unverified Devanagari reading aid**. The last field is not a published Hindi translation. Keep it opt-in and labelled as a draft.

The original strings come from [AlQuran Cloud Arabic](https://api.alquran.cloud/v1/quran/quran-uthmani) and [Urdu](https://api.alquran.cloud/v1/quran/ur.kanzuliman). The [surah catalogue](https://api.alquran.cloud/v1/surah) supports offline names and verse counts. No tashkeel, punctuation, translator's parentheses or apparent typographical errors in the source strings were corrected. In particular, review the repeated ہماری in 2:3 against a printed edition.

For the draft, [Rekhta Labs' character transliterator](https://huggingface.co/rekhtalabs/ur-2-hi-translit) supplied candidate readings locally. Context, repeated word mappings and manual corrections informed the final choices. The model does not run on the phone. Short vowels, pronouns, proper names, abbreviations, note markers and word boundaries still need review by a qualified Urdu and Devanagari reader. Review all 6,236 pairs before treating this as a verified edition. Check [provider terms](https://alquran.cloud/terms-and-conditions) and redistribution permission before publication.

The alignment check compares each source's edition, surah number, expected count, local and global ayah numbers and nonempty text. This checks coverage, not linguistic accuracy.
