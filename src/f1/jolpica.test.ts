import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixtureJson } from '../test-helpers.ts';
import { driversUrl, parseDrivers, parseSchedule, parseTeams, scheduleUrl, teamsUrl } from './jolpica.ts';

test('the addresses of a season’s calendar and standings', () => {
  assert.equal(scheduleUrl('current'), 'https://api.jolpi.ca/ergast/f1/current.json');
  assert.equal(scheduleUrl(2027), 'https://api.jolpi.ca/ergast/f1/2027.json');
  assert.equal(driversUrl(2026), 'https://api.jolpi.ca/ergast/f1/2026/driverStandings.json');
  assert.equal(teamsUrl(2026), 'https://api.jolpi.ca/ergast/f1/2026/constructorStandings.json');
});

test('the 2026 calendar as Jolpica gave it: 23 rounds, each weekend’s sessions in time order', () => {
  const s = parseSchedule(fixtureJson('schedule-current.json'))!;
  assert.equal(s.season, 2026);
  assert.equal(s.races.length, 23);
  const abuDhabi = s.races[22]!;
  assert.equal(abuDhabi.round, 23);
  assert.equal(abuDhabi.name, 'Abu Dhabi Grand Prix');
  assert.equal(abuDhabi.circuit, 'Yas Marina Circuit');
  assert.equal(abuDhabi.locality, 'Abu Dhabi');
  assert.deepEqual(abuDhabi.sessions.map((x) => x.kind), ['fp1', 'fp2', 'fp3', 'quali', 'race']);
  assert.equal(abuDhabi.sessions.at(-1)!.start, Date.parse('2026-12-06T13:00:00Z'));
  assert.ok(abuDhabi.sessions.every((x) => x.timed));
  // A sprint weekend: sprint qualifying on Friday, the sprint before qualifying on Saturday.
  const china = s.races[1]!;
  assert.deepEqual(china.sessions.map((x) => x.kind), ['fp1', 'sprintQuali', 'sprint', 'quali', 'race']);
});

test('a calendar not out yet has no races; a day without a time is noon UTC, untimed', () => {
  assert.deepEqual(parseSchedule(fixtureJson('schedule-2027.json')), { season: 2027, races: [] });
  const old = parseSchedule({ MRData: { RaceTable: { season: '1950', Races: [{ season: '1950', round: '1', raceName: 'British Grand Prix', date: '1950-05-13', Circuit: { circuitName: 'Silverstone Circuit', Location: { locality: 'Silverstone', country: 'UK' } } }] } } })!;
  assert.deepEqual(old.races[0]!.sessions, [{ kind: 'race', start: Date.parse('1950-05-13T12:00:00Z'), timed: false }]);
  assert.equal(parseSchedule({ detail: 'Not found.' }), null);
});

test('the drivers’ standings: position, three letters, name, team, points and wins', () => {
  const d = parseDrivers(fixtureJson('drivers-current.json'))!;
  assert.equal(d.season, 2026);
  assert.equal(d.round, 23);
  assert.equal(d.rows.length, 25);
  assert.deepEqual(d.rows[0], { pos: 1, code: 'ANT', given: 'Andrea Kimi', family: 'Antonelli', team: 'Mercedes', points: 442, wins: 10 });
  assert.deepEqual(d.rows.map((r) => r.pos), Array.from({ length: 25 }, (_, i) => i + 1));
  // Without a code, three letters of the family name.
  const noCode = parseDrivers({ MRData: { StandingsTable: { season: '1980', round: '1', StandingsLists: [{ season: '1980', round: '1', DriverStandings: [{ position: '1', points: '9', wins: '1', Driver: { givenName: 'Alan', familyName: 'Jones' }, Constructors: [{ name: 'Williams' }] }] }] } } })!;
  assert.equal(noCode.rows[0]!.code, 'JON');
});

test('the constructors’ standings', () => {
  const t = parseTeams(fixtureJson('constructors-current.json'))!;
  assert.equal(t.rows.length, 11);
  assert.deepEqual(t.rows[0], { pos: 1, name: 'Mercedes', points: 736, wins: 13 });
  assert.equal(parseTeams({ MRData: { StandingsTable: { season: '2027', StandingsLists: [] } } }), null);
});
