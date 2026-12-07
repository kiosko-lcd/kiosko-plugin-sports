/**
 * For the tests: the real answers recorded from Jolpica (src/fixtures, see
 * NOTICE), a `fetch` that serves them and keeps what was asked, a throwaway
 * cache folder, and the 2026 season as data.
 */
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHttp } from '@kiosko/sdk';
import { parseDrivers, parseSchedule, parseTeams } from './f1/jolpica.ts';
import { http, type F1Data } from './f1/source.ts';
import { AGENT } from './version.ts';

process.env.TZ = 'Europe/Madrid';

export const fixture = (name: string): string => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
export const fixtureJson = (name: string): unknown => JSON.parse(fixture(name));

export const tempDir = () => mkdtempSync(join(tmpdir(), 'sports-test-'));

export interface Asked {
  url: URL;
  headers: Record<string, string>;
}

const json = (body: string) => new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });

/** The standings recorded after round 23, said to be after an earlier round (what Jolpica shows before it fills a race in). */
export function standingsAfter(name: string, round: number): string {
  const j = fixtureJson(name) as { MRData: { StandingsTable: { round: string; StandingsLists: { round: string }[] } } };
  j.MRData.StandingsTable.round = String(round);
  j.MRData.StandingsTable.StandingsLists[0]!.round = String(round);
  return JSON.stringify(j);
}

/** A `fetch` that answers Jolpica's paths from `answers` (path → body, or a status), 404 otherwise. */
export function jolpica(answers: Record<string, string | number> = {}) {
  const asked: Asked[] = [];
  const all: Record<string, string | number> = {
    '/ergast/f1/current.json': fixture('schedule-current.json'),
    '/ergast/f1/2026.json': fixture('schedule-current.json'),
    '/ergast/f1/2027.json': fixture('schedule-2027.json'),
    '/ergast/f1/2026/driverStandings.json': fixture('drivers-current.json'),
    '/ergast/f1/2026/constructorStandings.json': fixture('constructors-current.json'),
    ...answers,
  };
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const h = init?.headers instanceof Headers ? Object.fromEntries(init.headers.entries()) : ((init?.headers ?? {}) as Record<string, string>);
    asked.push({ url, headers: Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v])) });
    const a = url.host === 'api.jolpi.ca' ? all[url.pathname] : undefined;
    if (typeof a === 'number') return new Response('{"detail":"Request was throttled."}', { status: a, headers: { 'content-type': 'application/json', 'retry-after': '120' } });
    return a !== undefined ? json(a) : new Response('{"detail":"Not found."}', { status: 404, headers: { 'content-type': 'application/json' } });
  }) as typeof globalThis.fetch;
  return { fetch, asked, paths: () => asked.map((a) => a.url.pathname) };
}

/** Makes the source ask through `f`, as at `now()`. */
export function useFetch(f: typeof globalThis.fetch, now: () => number): void {
  http.set(createHttp({ agent: AGENT, fetch: f, now }));
}

/** The 2026 season as Jolpica gave it on 7 December 2026, with its final standings. */
export function season2026(): F1Data {
  const s = parseSchedule(fixtureJson('schedule-current.json'))!;
  return { season: s.season, races: s.races, drivers: parseDrivers(fixtureJson('drivers-current.json'))!, teams: parseTeams(fixtureJson('constructors-current.json'))! };
}
