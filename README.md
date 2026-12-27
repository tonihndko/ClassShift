# ClassShift

**When the only step-free route closes, where can the whole class meet?**

[**Launch the live demo**](https://classshift.vercel.app/) · [Try the two scenarios](#try-the-two-scenarios) · [Run locally](#run-locally) · [Cosmo Hacks 2026](https://cosmohacks.devpost.com/)

[![ClassShift checks](https://github.com/tonihndko/ClassShift/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/tonihndko/ClassShift/actions/workflows/checks.yml)

ClassShift helps a campus coordinator respond to a lift outage. It checks for another step-free route, finds room changes that keep every class on time, and explains how much extra space to request when the available rooms cannot accommodate everyone.

[![ClassShift dashboard showing eight classrooms, six scheduled classes and 225 students in the Wednesday 13:00 session](docs/overview.png)](https://classshift.vercel.app/)

## Try the two scenarios

Open the [demo](https://classshift.vercel.app/) in a browser. No account, installation or API key is required. The class schedule is historical. The building layout and access conditions are simulated.

### 13:00 — Find space for 47 students

1. Choose **Report disruption**, turn on **Lift A out of service** and select **Apply changes**. BB 203 loses its step-free route.
2. Select **Find replacement rooms**. The largest vacant room has 45 seats. Scientific Writing needs 47. ClassShift finds two moves that keep both classes on schedule.

| Class | Original room | New room | Students | Seats |
| --- | --- | --- | ---: | ---: |
| Machine Elements I | AA 101 | Computer Lab | 28 | 45 |
| Scientific Writing | BB 203 | AA 101 | 47 | 50 |

3. Compare **Best fit** with **Alternative**. Both move two classes. Moving Machine Elements I instead of Engineering Drawing affects **75 students instead of 90**.
4. Select **Review changes**. Confirm access, availability and teaching requirements for each destination. Approve the simulation to preview and copy individual notices. You can also download or print the plan.

### 16:00 — Determine the smallest backup room

Keep Lift A offline and switch to **16:00**. Run the search again. Try **24 seats**, then **25**.

Seven classes meet simultaneously. After the outage, only six rooms can hold even the smallest group. BB 200 has 16 seats, and the Computer Lab is occupied. A 25-seat room can take Manufacturing Processes, freeing AA 101 for 47 students. ClassShift prepares a room request and blocks approval until a real destination can be verified.

**Try a different outcome.** Enable the backup ramp under **Edit disruption**. A verified route lets everyone stay in place. To test incomplete data, return to 13:00 with the lift and ramp unavailable and set Computer Lab teaching permission to **Unknown**. The app asks for verification before it relies on that room.

## Why this matters

[Universitas Brawijaya researchers](https://arsitektur.studentjournal.ub.ac.id/index.php/jma/article/download/2199/1131) observed wheelchair users encountering barriers between rooms and floors. [Student reporting from UIN Jakarta](https://lpminstitut.com/2025/12/23/kerusakan-lift-feb-saat-jam-kuliah/) documented lift interruptions during teaching hours. [Rock Valley College](https://www.rockvalleycollege.edu/_resources/files/procedures/2-20-040-Admin-Procedure-Inoperable-Elevator.pdf#page=3) includes classroom relocation in its outage procedure.

ClassShift brings accessible routing and scheduling into one decision. The coordinator can see why a room was excluded, who else would have to move and what information still needs confirmation. Students never need to disclose a diagnosis to use the demonstration.

## How the optimizer works

| Step | Decision |
| --- | --- |
| Reachability | Breadth-first search traces operational, verified step-free paths from the main entrance. Stairs and closed links are excluded. |
| Eligibility | Each class needs enough seats, a working projector, teaching permission and availability for the full meeting. Every class stays together. |
| Assignment | A bitmask dynamic program tracks occupied rooms and keeps the two best complete assignments. It minimizes class moves first, then displaced enrollment. Room IDs break remaining ties. |
| Explanation | If no assignment works, the solver tests whether missing verification could change the outcome. It identifies groups competing for too few rooms and tests one additional room at increasing enrollment thresholds. |
| Approval | A separate validation pass checks assignments and totals. Changing a session or room setting invalidates the previous plan. A failed computation offers a retry. |

The [solver](src/engine.ts) runs in a [Web Worker](src/worker.ts). The eight rooms in each session share a common start time, so a room can host at most one class in that session. This assumption keeps the search small and exact. An institution-wide timetable with staggered start times would need a different model.

## Run locally

The project uses React, TypeScript, Vite, Papa Parse, Zod, Lucide and Inter. Development and CI use Node.js 26 and npm. No environment variables are needed to run the app.

```sh
git clone https://github.com/tonihndko/ClassShift.git
cd ClassShift
npm ci
npm run dev
```

To create a self-contained offline copy, run `npm run build` and open `dist/index.html`. The production build bundles the data, fonts and worker. If the browser restricts clipboard access, copy the selected text manually.

## Verification

```sh
npm run build
npm test
npx playwright install chromium --only-shell
npm run test:e2e
```

To run the same browser suite against the public deployment from a macOS or Linux shell, use the following command.

```sh
PLAYWRIGHT_BASE_URL=https://classshift.vercel.app npm run test:e2e
```

- [Five engine tests](tests/engine.test.ts) include 120 seeded comparisons with exhaustive enumeration, both timetable scenarios, malformed data and unknown permissions.
- [Eight Chromium tests](tests/flows.spec.ts) cover room changes, notices, capacity trials, map controls, filtering, keyboard interaction, narrow screens, selected axe accessibility checks and recovery after a worker error.
- [GitHub Actions](.github/workflows/checks.yml) builds and tests pushes and pull requests. Vercel builds the production site from `main` using [the deployment configuration](vercel.json).

## Data, limits and credits

The [16-row English dataset](data/ITS-Wednesday-Schedule.csv) was transcribed and translated from the [ITS Industrial Mechanical Engineering timetable, 2024–25, page 2](https://www.its.ac.id/tmi/wp-content/uploads/sites/51/2024/10/Jadwal-Perkuliahan-DTMI-Semester-Gasal-2024-2025.pdf#page=2). Room identifiers, capacities, course codes and enrollment come from that source. The [scenario file](data/scenario.json) supplies illustrative access conditions. The demo does not describe an actual outage at ITS.

**Simulation boundary.** Changes live in the current browser tab and clear on reload or reset. The demo sends no messages and reserves no rooms. It is unsuitable for emergency navigation. The test results establish behavior on the supplied scenarios. Measuring attendance impact and validating the routes would require a campus pilot with students and staff.

Built for the **Tech for Student & Community Life** theme at Cosmo Hacks 2026. OpenAI Codex assisted with research, requirements, interface design, implementation, testing, deployment and documentation. The runtime makes decisions with deterministic algorithms and uses no AI service. Icons come from [Lucide](https://lucide.dev/). The bundled Inter typeface uses the [SIL Open Font License](FONT-LICENSE.txt).
