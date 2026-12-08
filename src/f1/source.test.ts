import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, jolpica, standingsAfter, tempDir, useFetch } from '../test-helpers.ts';
import { AGENT } from '../version.ts';
import { http, readF1, STANDINGS_RETRY } from './source.ts';

afterEach(() => http.set(undefined));
const at = (iso: string) => Date.parse(iso);
const H = 3_600_000;

test('the first read asks the calendar and both standings, with a User-Agent that names the plugin and nothing about the person', async () => {
  const j = jolpica();
  const now = at('2026-06-01T10:00:00Z');
  useFetch(j.fetch, () => now);
  const d = await readF1(tempDir(), now);
  assert.deepEqual(j.paths(), ['/ergast/f1/current.json', '/ergast/f1/2026/driverStandings.json', '/ergast/f1/2026/constructorStandings.json']);
  assert.equal(d.season, 2026);
  assert.equal(d.races.length, 23);
  assert.equal(d.drivers!.rows[0]!.code, 'ANT');
  const ua = j.asked[0]!.headers['user-agent']!;
  assert.ok(ua.startsWith(`${AGENT} Kiosko`), ua);
  assert.doesNotMatch(ua, /@|Mozilla/);
});

test('reads in between ask nothing; after half a day, the calendar and the standings again', async () => {
  const j = jolpica();
  const dir = tempDir();
  let now = at('2026-06-01T10:00:00Z');
  useFetch(j.fetch, () => now);
  await readF1(dir, now);
  for (let i = 1; i <= 8; i++) await readF1(dir, (now += 15 * 60_000));
  assert.equal(j.asked.length, 3, 'two hours of reads, nothing asked again');
  now = at('2026-06-01T22:01:00Z');
  await readF1(dir, now);
  assert.equal(j.asked.length, 6);
});

test('an hour after a race, the standings; until the round shows, again every half hour, not more', async () => {
  const dir = tempDir();
  // Before the Qatar race (round 22): the standings after round 21.
  const before = jolpica({ '/ergast/f1/2026/driverStandings.json': standingsAfter('drivers-current.json', 21), '/ergast/f1/2026/constructorStandings.json': standingsAfter('constructors-current.json', 21) });
  let now = at('2026-11-29T12:00:00Z');
  useFetch(before.fetch, () => now);
  assert.equal((await readF1(dir, now)).drivers!.round, 21);
  // The race ends at 18:00Z; at 19:01 the standings are asked, Jolpica still says 21.
  now = at('2026-11-29T19:01:00Z');
  await readF1(dir, now);
  assert.equal(before.paths().filter((p) => p.endsWith('driverStandings.json')).length, 2);
  await readF1(dir, now + STANDINGS_RETRY - 60_000);
  assert.equal(before.paths().filter((p) => p.endsWith('driverStandings.json')).length, 2, 'not before half an hour');
  const after = jolpica({ '/ergast/f1/2026/driverStandings.json': standingsAfter('drivers-current.json', 22), '/ergast/f1/2026/constructorStandings.json': standingsAfter('constructors-current.json', 22) });
  now += STANDINGS_RETRY;
  useFetch(after.fetch, () => now);
  assert.equal((await readF1(dir, now)).drivers!.round, 22);
  await readF1(dir, now + 2 * H);
  assert.equal(after.paths().filter((p) => p.endsWith('driverStandings.json')).length, 1, 'filled in: no more asking');
});

test('the season over: the next season’s calendar, once a day while it isn’t out', async () => {
  const j = jolpica();
  const dir = tempDir();
  let now = at('2026-12-07T19:00:00Z');
  useFetch(j.fetch, () => now);
  const d = await readF1(dir, now);
  assert.deepEqual(d.nextSeason, { season: 2027, races: [] });
  assert.ok(j.paths().includes('/ergast/f1/2027.json'));
  await readF1(dir, (now += 6 * H));
  assert.equal(j.paths().filter((p) => p === '/ergast/f1/2027.json').length, 1);
  await readF1(dir, (now += 19 * H));
  assert.equal(j.paths().filter((p) => p === '/ergast/f1/2027.json').length, 2);
});

test('a new season: the calendar changes, last season’s final standings until the first race', async () => {
  const dir = tempDir();
  const old = jolpica();
  let now = at('2026-12-07T19:00:00Z');
  useFetch(old.fetch, () => now);
  await readF1(dir, now);
  const next = fixture('schedule-current.json').replace(/"season":"2026"/g, '"season":"2027"').replace(/2026-/g, '2027-');
  const fresh = jolpica({ '/ergast/f1/current.json': next, '/ergast/f1/2027/driverStandings.json': JSON.stringify({ MRData: { StandingsTable: { season: '2027', StandingsLists: [] } } }) });
  now = at('2027-01-20T10:00:00Z');
  useFetch(fresh.fetch, () => now);
  const d = await readF1(dir, now);
  assert.equal(d.season, 2027);
  assert.equal(d.nextSeason, undefined);
  assert.equal(d.drivers!.season, 2026, 'last season’s final standings');
  assert.deepEqual(fresh.paths(), ['/ergast/f1/current.json', '/ergast/f1/2027/driverStandings.json', '/ergast/f1/2026/driverStandings.json', '/ergast/f1/2026/constructorStandings.json']);
});

test('Jolpica busy: what it had stays, asked again when it says; with nothing yet, the error', async () => {
  const dir = tempDir();
  let now = at('2026-06-01T10:00:00Z');
  useFetch(jolpica().fetch, () => now);
  await readF1(dir, now);
  const busy = jolpica({ '/ergast/f1/current.json': 429, '/ergast/f1/2026/driverStandings.json': 429 });
  now += 13 * H;
  useFetch(busy.fetch, () => now);
  const d = await readF1(dir, now);
  assert.equal(d.races.length, 23);
  const n = busy.asked.length;
  await readF1(dir, now + 60_000);
  assert.equal(busy.asked.length, n, 'not again within its retry-after');
  useFetch(jolpica({ '/ergast/f1/current.json': 503 }).fetch, () => now);
  await assert.rejects(readF1(tempDir(), now), /503/);
});

test('1 January: Jolpica’s "current" is the new year with no races; the season just over stays, with its champion', async () => {
  const dir = tempDir();
  let now = at('2026-12-31T20:00:00Z');
  useFetch(jolpica().fetch, () => now);
  await readF1(dir, now);
  // As Jolpica answers from 1 January until the new calendar is in (recorded: 2027.json, no races).
  const january = jolpica({ '/ergast/f1/current.json': fixture('schedule-2027.json') });
  now = at('2027-01-01T09:00:00Z');
  useFetch(january.fetch, () => now);
  const d = await readF1(dir, now);
  assert.equal(d.season, 2026);
  assert.equal(d.races.length, 23);
  assert.equal(d.drivers!.season, 2026);
  assert.deepEqual(d.nextSeason, { season: 2027, races: [] });
  assert.ok(!january.paths().includes('/ergast/f1/2027.json'), 'just told: not asked again at once');
  // Installed on 1 January, with nothing kept: last season's calendar instead.
  const fresh = jolpica({ '/ergast/f1/current.json': fixture('schedule-2027.json') });
  useFetch(fresh.fetch, () => now);
  const f = await readF1(tempDir(), now);
  assert.equal(f.season, 2026);
  assert.equal(f.drivers!.rows[0]!.code, 'ANT');
  assert.deepEqual(fresh.paths(), ['/ergast/f1/current.json', '/ergast/f1/2026.json', '/ergast/f1/2026/driverStandings.json', '/ergast/f1/2026/constructorStandings.json']);
});

test('nothing kept and Jolpica failing: not asked again every minute, the same error meanwhile', async () => {
  const dir = tempDir();
  let now = at('2026-06-01T10:00:00Z');
  const down = jolpica({ '/ergast/f1/current.json': 503 });
  useFetch(down.fetch, () => now);
  await assert.rejects(readF1(dir, now), /503/);
  for (let i = 0; i < 10; i++) await assert.rejects(readF1(dir, (now += 60_000)), /503.*asking again at/);
  assert.equal(down.asked.length, 1, 'ten minutes of retries by Kiosko, one request');
  now += 6 * 60_000;
  await assert.rejects(readF1(dir, now), /503/);
  assert.equal(down.asked.length, 2);
});
