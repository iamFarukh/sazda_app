---
name: sazda-app
description: Continue work on the Sazda React Native Islamic app. Use for its Home and tab performance, prayer and location logic, onboarding, authentication, Quran library or reader, design reviews, animation, device builds and regression testing.
---

# Sazda engineering workflow

Work in the existing checkout. Start with the latest user request, then read the relevant notes below. These notes are self-contained and require no access to the original chat or global skills. Current code, measurements and explicit user direction supersede historical notes.

- [Latest handoff and remaining work](references/handoff.md) covers the real phone findings and next investigation.
- [Screen design and motion](references/design.md) covers each surface, continuity, accessibility and review.
- [Prayer and Quran correctness](references/domain.md) covers timing, GPS, regional preferences, offline data and boundary tests.
- [Interaction references from open-ui](references/open-ui.md) covers how to find real app recordings for a pattern and adapt them before designing new motion.
- [Build, profile and verify](references/performance.md) covers commands, device procedure and performance decisions.

## How to work

1. Check `git status --short` and the relevant diffs, including untracked files. Much of this app was developed in an already modified tree. Preserve existing work, local settings, credentials and data. Avoid re-cloning into a nested directory or replacing files from HEAD blindly.
2. Identify the affected screen, entry and exit paths, stores, hooks, native integration and matching tests. Trace the visible symptom to its source. For a review request, list reproducible issues, severity, evidence and proposed fixes first. Respect requests to wait before editing.
3. Work screen by screen. Prioritize wrong prayer data, crashes, freezes and missed input before visual refinements. Limit shared changes to what the task needs. Preserve the app's Islamic identity. Keep updates short and explain real tradeoffs.
4. Capture a baseline on the target device for performance work. Make a focused change, test the same scenario and keep measured improvements. Check interruption, reverse motion, cold launch, repeat visits, accessibility and offline behavior as applicable.
5. Run relevant tests plus the project checks. Review the final diff. Report what was installed, what was actually observed, what remains and any device-specific choices. Never infer smoothness from passing unit tests.
6. When asked to preserve progress, update the handoff with the new baseline, affected files, tests and remaining issues. Keep private account details, device identifiers, personal screenshots and secrets outside the repository.
