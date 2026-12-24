# Interaction references from open-ui

[21ar/open-ui](https://github.com/21ar/open-ui) is a public library of recorded app interactions (about 3,000 entries across 750 apps). Each entry has a video, sampled frames and a `DESIGN.md` describing states, layout and measurements. Use it before inventing new motion for a Sazda surface: find how polished apps solve the same trigger, then adapt the behavior to Sazda's own components and tokens. Never copy assets, colors or brand styling, and do not vendor the repository into this project.

## Lookup

The full clone exceeds 112 MB and is slow. Fetch individual files into a temporary folder outside the repo:

```sh
base=https://raw.githubusercontent.com/21ar/open-ui/main
mkdir -p /tmp/open-ui && cd /tmp/open-ui
curl -sLO $base/AI.md
curl -sL $base/guides/index.json -o index.json
curl -sL $base/browse/tags.md -o tags.md
curl -sL $base/browse/tag-segmented-control-3051dff3.md -o tag.md
curl -sL $base/guides/references/<code>/DESIGN.md -o d-<code>.md
curl -sL "$base/library/by-app/<App>/shots/<folder>/video.mp4" -o clip.mp4
```

1. Read `AI.md` for the current workflow.
2. Find candidates via `browse/tags.md` (gesture or component) or `guides/index.json`. In the index, `apps` maps app names to guides, `entries` maps ten-digit reference codes to `guides/references/<code>/DESIGN.md`, `images` maps media files, and `legacy_entries` keeps old IDs. Preserve leading zeros.
3. Pick two references: one close match for the trigger and surface, and one that handles a different constraint (for example a tab switch plus a sheet selection).
4. Open each `DESIGN.md`, then the linked `video.mp4`. Extract frames with `ffmpeg -i clip.mp4 -vf "fps=12,scale=200:-1,tile=8x4" -frames:v 1 frames.png` and scrub them. The video tables sample keyframes only, so they can miss a quick tap or overshoot. Do not claim exact easing or typefaces from measurements alone.

Tag pages most relevant to Sazda: Segmented Control (`tag-segmented-control-3051dff3.md`), Picker (`tag-picker-b0220777.md`), Bottom Sheet (`tag-bottom-sheet-9110fe09.md`), Tabs (`tag-tabs-2a4d562b.md`), Swipe (`tag-swipe-378dced1.md`), Counter (`tag-counter-f4018045.md`), Progress (`tag-progress-1b90271d.md`), Onboarding (`tag-onboarding-8d49e065.md`), Checkmark (`tag-checkmark-02d0d187.md`), Success State (`tag-success-state-a324f2eb.md`), Streak (`tag-streak-ac4792cf.md`) and Calendar (`tag-calendar-adab5090.md`).

## Before coding

| Decision | Establish |
| --- | --- |
| State | Resting view, input, intermediate states, commit condition, cancellation and final focus. Keep the committed value separate from any preview. |
| Layout | The persistent anchor, and bounds, clipping and wrapping at both endpoints. |
| Motion | Start, peak and settle times from the frames. Separate gesture tracking from release animation. |
| Visual style | Map to existing Sazda type, surfaces, spacing and `motion` easings in the theme. |
| Accessibility | A button alternative to every gesture, labelled state changes and a reduced-motion path that swaps content without travel. |
| Resilience | Interrupted input, fast repetition, back navigation, long labels and large text. |

## Verifying

- Touch: record the emulator with `screenrecord --time-limit N` run detached, wait for it to finish, then pull and tile frames.
- Reduced motion: Reanimated's `useReducedMotion` on Android reads `transition_animation_scale`, not `animator_duration_scale`. Set it to 0 only on the emulator, force-stop and relaunch, test, then set it back to 1. Never change settings on the user's phone. TrueSheet's native present animation is not affected by this flag.
- Keyboard: Tab and D-pad currently do not move focus across the main React Native screens, which is an app-wide gap. Focus does work inside React Native `Modal` dialogs.
- Report the reference codes used, and keep what was seen in the media separate from your own implementation choices.

## Consulted so far

| Reference | Observed | Sazda adaptation |
| --- | --- | --- |
| [1188853640 Perplexity Plan Tab Switcher](https://github.com/21ar/open-ui/blob/main/guides/references/1188853640/DESIGN.md) | Triggered by a segment tap. Heading and control stay anchored. The pill travels in about 130–170 ms, blends its color midway and settles without overshoot. Content crossfades in place in about 100 ms. | Tasbeeh goal pill shortened from 280 to 220 ms with soft easing, 200 ms label color fade, and the phrase swaps in place. The Quran library tab tap slide (300 ms) follows the same anchored-rail idea. |
| [1898572494 Perplexity Model Selection Sheet Morph](https://github.com/21ar/open-ui/blob/main/guides/references/1898572494/DESIGN.md) | Triggered by tapping the current model. The sheet rises in about 270 ms with a slight spring over a dimmed background, and the current item is pre-highlighted. On selection the check moves, holds about 200 ms, then the sheet returns to the opener, which shows the new value. | DhikrSheet opens scrolled to the current row. Selecting fills the radio at once and fades the row over 160 ms. After a 180 ms hold the sheet dismisses, and the choice is applied only after dismissal so the counter changes in place. Reduced motion removes the hold and radio zoom. |
