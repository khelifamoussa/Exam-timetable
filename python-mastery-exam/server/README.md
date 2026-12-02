# Single-session exam service

Deployment is pending selection of the Supabase project. Do not publish the new frontend with an empty session endpoint: it intentionally blocks exam starts.

## Deploy

1. Inspect the target database and apply `schema.sql` once using a migration named `pme_single_session`.
2. Generate the deployment-only `roster.ts` from the existing `../roster-hashes.js` using `prepare-roster.py`. Do not commit the generated identity dataset. Deploy `index.ts` and `roster.ts` as an Edge Function named `pme-session`. Use `verify_jwt: false`: the handler performs the existing roster credential check, and subsequent operations require the random attempt token. The service-role key stays in the Edge Function environment.
3. Set `window.PME_SESSION_ENDPOINT` in `../session-config.js` to the deployed function URL.
4. Test with a dedicated test identity in a staging roster, verify restricted table/RPC permissions, and run Supabase security advisors before publishing.
5. Publish the frontend together with `exam-guard.js`, `session-client.js`, and `session-config.js`.

## Behavior

- PostgreSQL serializes starts per student, with a unique active-attempt constraint and at most two attempt numbers. Repeated start requests with the same token are idempotent.
- Another device gets `account_in_use` without consuming an attempt or kicking out the original student. Cancellation releases the account; only the final attempt can then be started.
- Hidden pages, pagehide, app switching, screen locking, navigation and reload cancel an active attempt. Ordinary blur, keyboard focus, internal navigation and submission do not.
- Cancellation is persisted locally and sent with fetch keepalive, then replayed before the next login. Offline exits may remain locked centrally until the original phone reconnects or the 30-minute deadline plus 30 seconds expires. This is deliberate: another device cannot steal an active exam during a connection interruption.
- Closing/killing a browser without delivering page events cannot be guaranteed detectable. Browser-side detection is not a kiosk or a guarantee against modified JavaScript, split-screen apps or outside devices.
- Start requires server connectivity. The questions/answers remain usable locally during an interruption while the page remains open. Completion must be acknowledged by the server before it is presented as successful.
- Existing local demo history is kept under the old storage key, not imported as trusted server attempts. The supervised session service begins a new attempt ledger.

## Scope and remaining limits

The previous name + registration-number roster login is retained; these are not strong credentials and someone knowing both can impersonate a student. Strong ownership requires individually issued passwords or codes. The existing local deterministic grader and local administrator/review panel are retained. Scores are not tamper-proof. Do not describe this change as complete exam security.

## Validation

`node --test tests/exam-session.test.cjs`

Install `@electric-sql/pglite@0.3.14` in a scratch prefix, then:

`NODE_PATH=/path/to/node_modules node --test tests/exam-database.test.cjs`

The database test executes the real SQL in embedded PostgreSQL. It covers ownership, conflicting starts, idempotency, terminal cancellation/completion, the exact attempt cap, expiration and anonymous/authenticated permission denial. Embedded PostgreSQL serializes requests, so a live multi-connection race test is still required after deployment.
