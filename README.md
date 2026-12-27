# ClassShift

ClassShift helps a campus coordinator find a step-free classroom when an elevator fails. It preserves start and end times, ranks complete room assignments and shows the minimum extra room size when the available rooms cannot accommodate the schedule.

## Run the demo

Open **dist/index.html** in a modern browser. The production build includes the timetable, styles, fonts and optimizer and works from disk without a network connection. Only the optional source timetable link opens an external site. If the browser blocks clipboard access, the app selects the text for manual copying.

### Walkthrough

1. On Wednesday at 13:00, select **Report disruption**, enable **Lift A out of service**, then **Apply changes**. BB 203 loses its step-free route.
2. Select **Find replacement rooms**. Compare 75 students moved with the alternative affecting 90. The best plan moves Machine Elements I to the Computer Lab and Scientific Writing to AA 101.
3. Select **Review changes**. Confirm the route, availability and equipment for both destinations. Approve the simulation. Copy a class notice, save the summary or print it.
4. Switch to 16:00. The outage persists and the previous approval clears. Run the search again. Try 24 seats, then 25. Copy the request for a room that could take Manufacturing Processes. A hypothetical room cannot be approved.
5. Edit the disruption to enable the backup ramp. Inspect the route in List view. Select any room to edit availability, step-free access, permission or equipment. Try setting Computer Lab permission to Unknown at 13:00 with the lift and ramp unavailable.
6. Use Reset to clear changes. The simulation is local to this tab and resets on reload. No real reservations, messages or access reports are created.

## Developer setup

Tested with Node 26 and npm 11. Run from the project root.

```sh
npm ci
npm run dev
```

Build and test with the following commands.

```sh
npm run build
npm test
npx playwright install chromium --only-shell
npm run test:e2e
npm run preview
```

The browser suite starts its own preview server on 127.0.0.1 port 4618. Use the build step first. Static hosting uses dist as its output directory. GitHub Actions runs the build and test steps on push and pull requests.

## Design and results

- React, Inter, Lucide, TypeScript, CSS and SVG provide the interface. Vite builds a single file. Papa Parse and Zod validate the schedule.
- src/engine.ts uses breadth-first reachability on the synthetic graph. Every assignment requires sufficient seats, availability through the meeting end, a step-free path, permission and a projector. A second, optimistic check can identify missing verification. Unknown data never qualifies an approved plan.
- Meetings start together within a session. A dynamic program over used-room bitmasks keeps the two best assignments ranked by class moves, total displaced enrollment and destination IDs. A separate validation pass checks the plan. The optimizer runs in a Web Worker. A change to the session or facilities invalidates the old plan.
- For an infeasible assignment, the engine finds a group of classes with fewer candidate rooms than classes. It tries one extra fully equipped room at increasing enrollment thresholds. A timeout or worker failure offers a retry.
- Five Vitest tests include 120 seeded comparisons against exhaustive enumeration. Six Playwright tests cover approval, print and download, shortages, permission changes, keyboard interaction, selected axe checks, clipboard fallback and worker recovery. These automated tests do not establish full accessibility conformance or field impact.

## Sources, limits and AI disclosure

The 16 rows in data/ITS-Wednesday-Schedule.csv were transcribed and translated from the [ITS historical timetable, page 2](https://www.its.ac.id/tmi/wp-content/uploads/sites/51/2024/10/Jadwal-Perkuliahan-DTMI-Semester-Gasal-2024-2025.pdf#page=2). The illustrative layout, route connections, operating hours, lift, ramp, permissions, equipment and outages are fictional. The schedule contains no student identities. A real deployment would require verified building data, approval authority, access controls and validation by staff and students. Do not use this demo to navigate a campus or respond to emergencies.

Codex assisted with research, product design, implementation, tests and documentation. Describe your own contributions and AI assistance accurately in your submission. Review the code, source credits and [event rules](https://cosmohacks.devpost.com/rules) before publishing.
