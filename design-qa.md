# YEW OS Admin design QA

- Visual source: approved Show Detail (`exec-a08c9795-95b2-4abe-bb7a-565d553ef0e5.png`, 852 × 1846) and reviewed boards for Shows (`exec-7b0cfa8e`), Dashboard (`exec-1bbe81c5`), Tasks (`exec-1bfe4a19`), and Settings (`exec-18f0cb24`) in `~/.codex/generated_images/01a25169-8e12-7a53-9541-32d8ebcaae81/`.
- Browser evidence: `admin-show-detail.png`, `admin-shows.png`, `admin-dashboard.png`, `admin-tasks.png`, and `admin-settings.png` in `~/.codex/visualizations/2026/12/07/01a25169-8e12-7a53-9541-32d8ebcaae81/`. Each 1878 × 1072 board combines unscaled Chromium captures at 1440 × 1024 and 390 × 844, device scale factor 1. The standalone 390 × 844 phone crop strips the board margin. Compared content regions at their respective viewport widths; the generated art is a directional reference rather than a pixel baseline.
- State: ready, read view, populated demo song list and Thai note in an isolated browser context. No user records were modified by the capture.

## Findings and fixes

- First capture placed Song list under team and photos on mobile. The final document order is facts, Song list, then Notes/team/photos, with Song list alongside facts on desktop. The current phone crop confirms the list and Notes follow the time and locations.
- First capture showed open Settings lists and stacked Tasks controls. Settings categories now use native disclosures and Tasks share a single search/filter/view toolbar. Final Settings and Tasks boards show the compact states.
- Compared the shared dark palette, status colors, date rail, spacing, icons, labels and content. Softer lines, smaller type and the retained demo controls are intentional. The screenshot mockups contain no decorative assets that need recreation. The browser loaded the local Noto Sans Thai face for Thai text.

## Verification

- Chromium checked 320, 390, 1024 and 1440 CSS px, long Thai show and venue names, side-by-side facts, and keyboard opening/closing of mobile navigation. No page errors during the capture.
- TypeScript, ESLint and all 19 Playwright tests passed, including map labels, saved data, team, notes, photos, setlist reorder and clipboard, task states, Settings, navigation, and store checkout guard.
- Remaining comparison limits: native iOS rendering and a live Maps response were outside this layout QA run. The setlist and Maps tests use isolated demo data and a mocked resolver where applicable.

final result: passed
