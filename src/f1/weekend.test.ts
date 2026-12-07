import { test } from 'node:test';
import assert from 'node:assert/strict';
import { season2026 } from '../test-helpers.ts';
import { lastFinished, lastResultAt, liveSession, nextRace, nextSession } from './weekend.ts';

const { races } = season2026();
const at = (iso: string) => Date.parse(iso);

test('the next weekend: the one whose race hasn’t ended', () => {
  assert.equal(nextRace(races, at('2026-03-01T00:00:00Z'))!.name, 'Australian Grand Prix');
  assert.equal(nextRace(races, at('2026-12-06T14:30:00Z'))!.round, 23, 'during the last race');
  assert.equal(nextRace(races, at('2026-12-06T15:30:00Z')), undefined, 'the season is over');
});

test('the session on now, and the next one', () => {
  const abuDhabi = races[22]!;
  const q = at('2026-12-05T14:00:00Z');
  assert.equal(liveSession(abuDhabi, q + 30 * 60_000)!.kind, 'quali');
  assert.equal(liveSession(abuDhabi, q + 61 * 60_000), undefined);
  assert.equal(nextSession(abuDhabi, q - 1)!.kind, 'quali');
  assert.equal(nextSession(abuDhabi, q + 1)!.kind, 'race');
  assert.equal(liveSession(abuDhabi, at('2026-12-06T14:59:00Z'))!.kind, 'race');
});

test('the last race over an hour ago, and when the last race or sprint ended', () => {
  assert.equal(lastFinished(races, at('2026-12-06T15:30:00Z'), 3_600_000)!.round, 22);
  assert.equal(lastFinished(races, at('2026-12-06T16:00:00Z'), 3_600_000)!.round, 23);
  // China's sprint (Saturday 03:00Z) counts too.
  assert.equal(lastResultAt(races, at('2026-03-14T05:00:00Z'), 3_600_000), at('2026-03-14T05:00:00Z'));
  assert.equal(lastResultAt(races, at('2026-01-01T00:00:00Z')), 0);
});
