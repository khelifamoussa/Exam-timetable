# Supervised Python exam

The deployed service uses a separate Supabase project. `admission.sql` is the standalone schema and `admission.ts` is the `pme-admission` Edge Function. Tables and RPC are inaccessible to anonymous/authenticated client roles; only the service role can call the RPC. Supervisors authenticate using Supabase Auth; the function verifies their token and confirmed email before passing identity to SQL. Owner and per-event supervisor allowlists are server-side.

## Student flow

- View room, official start and check-in time in Africa/Algiers.
- Check in from 15 minutes before official start. A unique event/student row reserves one random session token; concurrent devices cannot take over.
- A supervisor individually confirms physical presence. Approval alone never starts the exam.
- After official start and approval, the student presses Start. PostgreSQL fixes an individual deadline 30 minutes later. Repeated requests do not reset it.
- Autosave uses monotonically increasing versions, so delayed requests cannot overwrite newer answers.
- Hidden/pagehide events save and permanently close the attempt, including in the waiting room. Blur/keyboard focus and internal question navigation do not close it.
- Explicit completion is shown as successful only after server acknowledgement. The supervisor gets a separate `mayLeave` flag: explicit completion or the student's deadline allows permission to leave; lost connectivity or a page exit does not imply early permission.
- The owner or an assigned invigilator/teacher can authorize a second and final attempt. The first record is preserved in an audit snapshot; the old token is invalidated. No third attempt is possible. The student has 30 minutes to claim an authorized retry and then a 30-minute exam.

## Administration

`../supervisor.html` is separate from the student entrance. The owner creates future official exams or a fresh demo starting two minutes later. Demo accounts use name `طالب تجريبي` and registration `DEMO001` through `DEMO999` and are accepted only for demo events. Each new demo event has independent records. No official exam has been preconfigured.

The owner creates a password account using the selected owner email, verifies that mailbox, then signs in. Supervisor accounts get no automatic access; their verified emails must be assigned when the owner creates an event. Passwords are never stored in this repository.

## Deploy/redeploy

1. Apply `admission.sql` once through a named migration. Subsequent changes require a new migration.
2. Generate deployment-only `roster.ts` using `prepare-roster.py`; do not commit that generated identity dataset.
3. Apply `results-migration.sql` after the base migration. Deploy `admission.ts`, `exam-engine.mjs` and `roster.ts` as `pme-admission`, `verify_jwt:false`. The handler performs roster/session authentication for students and validates Supabase Auth for staff. The service-role key stays server-side.
4. Configure the public project URL/key and endpoint in `../session-config.js`.
5. Seed the selected owner's email in `pme_owners` through a trusted database connection.

## Validation and limits

Node tests cover the real SQL in PGlite, including presence approval, official-start gate, individual deadline, conflicting sessions, terminal exit, monotonic saves, owner-only final retry and denied anonymous RPC/table access. Live API tests additionally cover simultaneous check-in and save/exit behavior. DOM integration tests with controlled server responses exercise the student flow and owner dashboard. A Playwright browser test is included, but was not run here because browser download was unavailable (HTTP 403).

Browser visibility is best effort: forcibly killing the browser may suppress events, and an offline exit cannot reach the server until reconnection. The durable outbox replays terminal operations; reservations cannot be stolen during network loss. This is not a kiosk browser, and cannot prevent use of another device or deliberately modified JavaScript. Name + registration login is retained from the original app and does not prove identity; the invigilator must verify the physically present person. Questions and rubric scoring now run on the server. This is a provisional static rubric, not Python execution; teachers must review semantically equivalent solutions. Teachers/owners can inspect answers, adjust per-question marks with an audit reason, export CSV and print reviews. Invigilators see totals and can grant the last retry, but cannot inspect or change marks. The server withholds student scores until two hours after max(deadline, closure); answer/point review additionally requires an individual teacher permission after that time. Student result lookup uses the existing name/registration credentials and does not reopen an attempt.


Use `node --test tests/exam-results.test.cjs tests/exam-dom.test.cjs tests/exam-session.test.cjs` with PGlite 0.3.14 and jsdom 26.1.0 available. `tests/exam-admission.test.cjs` validates the original base schema; the results test validates the migrated schema.

## Next Generation lab branch

The branch preserves the original two migrations and routes. The additive migration in
`supabase/migrations/` keeps legacy events on their original grading scale and enables
two executable exercises for events created with an `assessment` configuration. See the
[verification report](../docs/VERIFICATION.md) and [sample answer sheet](../docs/sample-corrected-answer.pdf).

### Runtime configuration

1. In a disposable Supabase environment, apply the base SQL, the results migration and
   then the new migration. Keep the order and verify an existing reviewed legacy grade.
2. Generate the private `roster.ts` using `prepare-roster.py`. Deploy the Edge Function with
   `admission.ts`, `exam-engine.mjs`, `exercises.mjs` and `roster.ts`, under the existing
   `pme-admission` slug. Bootstrap faculty access with a verified Supabase Auth account
   whose lowercase email is present in `pme_owners`. An owner assigns invigilators and
   teachers by verified email per event.
3. Provision a dedicated Linux host with Node 24 and rootless Docker using systemd and
   cgroup v2. Use the Docker service account's `$XDG_RUNTIME_DIR/docker.sock`, which
   defaults to `/run/user/<uid>/docker.sock` when `XDG_RUNTIME_DIR` is unset. Set
   `PME_DOCKER_SOCKET` only if the local rootless socket is elsewhere. Pull the exact
   image digest declared in `judge/python.mjs` into this daemon. Run
   `node judge/service.mjs --check` from this directory as the service account.
   This command needs no Supabase credentials. It runs a fixed Python program inside the
   sandbox and verifies stdin, the Python version, CPU, memory, swap and process limits,
   the isolated network, a read-only root filesystem and unprivileged execution. Enable
   systemd delegation of the CPU, memory and PID controllers if the check reports
   missing limits. The service repeats this preflight before accepting connections or
   claiming grading jobs. Keep `node judge/service.mjs` on localhost behind a TLS reverse
   proxy with timeouts that allow the configured sandbox startup limit.
4. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and a random `PME_JUDGE_TOKEN` in the
   service host environment. Set the HTTPS `PME_JUDGE_URL` and the same token in Edge
   Function secrets. The service needs authenticated access to the private grading
   RPCs. Browser code only uses the publishable project key and admission endpoint.
5. Verify the Supabase Realtime broadcast using one staff session and one student
   session. The student and staff channels pass no private payload and trigger a
   protected status read. Polling remains available when notifications are interrupted.
6. Before switching GitHub Pages, finish the two-role smoke test, grade queue execution,
   CSV/PDF checks and the load test against a separate deployment. Schedule the
   migration outside an active exam and back up existing results first. Retain the
   prior frontend and Edge Function release for rollback. Leave additive data in
   place if reverting application code, especially once new assessments exist.

The browser editor bundle is built with `npm ci && npm run build` in `../editor`.
Run `node --test tests/*.test.cjs` from the repository root with PGlite 0.3.14 and
jsdom 26.1.0 installed. `tests/exam-ui.cjs` requires Playwright and Chromium.
`tests/exam-load.mjs` runs 150-user request waves. Both integration scripts require an
isolated loopback deployment and a verified test faculty user. The UI script also
requires the synthetic roster identity `LOCAL001 / Local Learner`. Set
`PME_LOCAL_STAFF`, `PME_LOCAL_PASSWORD`, `PME_LOCAL_ANON` and `PME_TEST_ORIGIN` for
the isolated deployment. PDF printing uses the browser system dialog. Select
**Save as PDF** to save a single answer sheet or a batch from the faculty dashboard.

If model answers are needed, configure `PME_REFERENCE_SOLUTIONS` as a private JSON
mapping of exercise IDs to Python source in the Edge Function environment. The
power solution can use `{{voltage}}`. Keep this secret outside the public repository.
Reference answers appear only after the session enables them and the teacher grants review.
Private grading inputs are generated inside the admission function for each attempt.
