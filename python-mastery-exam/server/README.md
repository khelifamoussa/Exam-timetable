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
