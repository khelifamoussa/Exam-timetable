const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');

const server = join(__dirname, '../python-mastery-exam/server');
const migrations = join(server, 'supabase/migrations');
const email = 'faculty@example.test';
const assessment = {
  duration: 17, checkin: 15, attempts: 1, releaseDelay: 0,
  exercises: ['linear', 'measurements'], marks: [8, 12],
};
const tokens = new Map();
const studentKey = 'a'.repeat(64);
const { strictEqual: equal } = assert;

test('manages events without changing reservations, authorization, or result history', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      grant usage on schema auth to service_role;`);
    for (const file of ['admission.sql', 'results-migration.sql']) {
      await db.exec(readFileSync(join(server, file), 'utf8'));
    }
    for (const file of readdirSync(migrations).filter(file => file.endsWith('.sql')).sort()) {
      await db.exec(readFileSync(join(migrations, file), 'utf8'));
    }
    const owner = randomUUID();
    await db.query('insert into auth.users values ($1)', [owner]);
    await db.query('insert into public.pme_owners values ($1)', [email]);
    const rpc = async (action, event, payload = {}, actor = null, jwtEmail = null, key = studentKey) => {
      const reservation = event+'|'+key;
      if (!tokens.has(reservation)) tokens.set(reservation,randomUUID());
      return (await db.query('select public.pme_admission_command($1,$2,$3,$4,$5,$6,$7) as value',
        [action, event, key, tokens.get(reservation), actor, payload, jwtEmail])).rows[0].value;
    };
    const staff = (action, event, payload) => rpc(action, event, payload, owner, email);
    const life = (event, command, fields) => staff('event_lifecycle', event, { command, ...fields });
    const create = (mode, fields) => staff('manage_event', null, {
      title: mode, room: '210', mode, startsAt: new Date(Date.now()+3_600_000).toISOString(), assessment, ...fields,
    });
    const attendance = { name: 'Test Student', registration: 'TEST001', cohort: { specialty: 'ELT' } };
    const request = { requestId: randomUUID() };
    const official = (await create('now', request)).id;
    equal((await create('now', request)).id, official);
    const scheduled = (await create('scheduled')).id;
    const demo = (await create('demo')).id;
    const draft = (await create('draft')).id;
    const emptyDemo = (await create('demo')).id;
    const officialEvents = (await rpc('events', null)).events;
    assert.deepEqual(new Set(officialEvents.map(e => e.id)), new Set([official, scheduled]));
    const opened = officialEvents.find(e=>e.id===official);
    assert.ok(Date.parse(opened.startsAt)<=Date.now());
    equal(opened.checkinAt,opened.startsAt);
    assert.ok(Date.parse(officialEvents.find(e=>e.id===scheduled).checkinAt)>Date.now());
    assert.deepEqual((await rpc('events', null, { demoId: demo })).events.map(e => e.id), [demo]);
    equal((await rpc('checkin', scheduled, attendance)).error, 'checkin_not_open');
    equal((await rpc('checkin', draft, attendance)).error, 'event_unavailable');
    equal((await rpc('checkin', demo, attendance)).error, 'invalid_identity');
    equal((await rpc('event_lifecycle', official, { command: 'archive' })).error, 'forbidden');
    equal((await rpc('event_lifecycle', official, { command: 'archive' }, owner, 'unauthorized@example.test')).error, 'forbidden');
    await assert.rejects(db.exec("set role authenticated; select public.pme_admission_command('events',null)"), /permission denied/);
    await db.exec('reset role');
    const checked = await rpc('checkin', official, attendance);
    equal(checked.state, 'pending');
    equal((await rpc('begin', official)).error, 'not_approved');
    equal((await life(official, 'rename', { title: 'Renamed exam' })).ok, true);
    equal((await life(official, 'archive')).ok, true);
    equal((await life(official, 'delete', { confirmedTitle: 'Renamed exam' })).error, 'event_has_history');
    equal((await rpc('checkin', official, attendance, null, null, 'b'.repeat(64))).error, 'event_unavailable');
    assert.ok(!(await rpc('events', null)).events.some(e=>e.id===official));
    await staff('approve', official, { admissionId: checked.id, presentConfirmed: true });
    const { generateLab } = await import('../python-mastery-exam/server/exercises.mjs');
    const questions = generateLab(assessment, official, 1);
    const started = await rpc('begin', official, { attemptId: checked.attemptId, questions });
    equal(started.state, 'active');
    equal((Date.parse(started.endsAt)-Date.parse(started.startedAt))/60000, 17);
    equal((await rpc('finish', official, { answers: { 0: 'print(1)' }, version: 1 })).state, 'completed');
    equal((await rpc('result', official)).state, 'completed');
    const entry = (await staff('staff_events', null)).events.find(e=>e.id===official);
    equal(entry.visibility, 'archived');
    equal(entry.attemptCount, 1);
    equal((await life(official, 'restore')).ok, true);
    equal((await staff('staff_events', null)).events.find(e=>e.id===official).visibility, 'hidden');
    equal((await life(official, 'publish')).ok, true);
    const demoStudent = { ...attendance, name: 'طالب تجريبي', registration: 'DEMO001', cohort: { specialty: 'DEMO' } };
    equal((await rpc('checkin', official, demoStudent)).error, 'invalid_identity');
    const demoKey = 'c'.repeat(64);
    const demoCheckin = await rpc('checkin', demo, demoStudent, null, null, demoKey);
    equal(demoCheckin.state, 'pending');
    await staff('approve', demo, { admissionId: demoCheckin.id, presentConfirmed: true });
    equal((await rpc('begin', demo, { attemptId: demoCheckin.attemptId, questions }, null, null, demoKey)).state, 'active');
    equal((await rpc('finish', demo, { answers: { 0: 'print(1)' }, version: 1 }, null, null, demoKey)).state, 'completed');
    equal((await rpc('result', demo, {}, null, null, demoKey)).released, true);
    equal((await life(demo, 'delete', { confirmedTitle: 'demo' })).error, 'event_has_history');
    equal((await life(draft, 'delete', { confirmedTitle: 'incorrect' })).error, 'confirmation_mismatch');
    equal((await life(draft, 'delete', { confirmedTitle: 'draft' })).ok, true);
    equal((await life(emptyDemo, 'delete', { confirmedTitle: 'demo' })).ok, true);
  } finally {
    await db.close();
  }
});
