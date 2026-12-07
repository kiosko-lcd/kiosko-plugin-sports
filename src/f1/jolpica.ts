/**
 * Formula 1 from Jolpica (https://api.jolpi.ca), the volunteer-run successor
 * of the Ergast API: the season's calendar with the time of every session,
 * and the drivers' and constructors' standings. Its data is under CC BY-NC-SA
 * 4.0: the widgets credit it. Parsers of its Ergast-style JSON into what the
 * widgets paint, and nothing else.
 */

export const JOLPICA_HOST = 'api.jolpi.ca';
const BASE = `https://${JOLPICA_HOST}/ergast/f1`;

/** A season's calendar (`current`, or a year). */
export const scheduleUrl = (season: 'current' | number) => `${BASE}/${season}.json`;
export const driversUrl = (season: 'current' | number) => `${BASE}/${season}/driverStandings.json`;
export const teamsUrl = (season: 'current' | number) => `${BASE}/${season}/constructorStandings.json`;

/** The sessions of a weekend, in the order they are usually run. */
export const SESSION_KINDS = ['fp1', 'fp2', 'fp3', 'sprintQuali', 'sprint', 'quali', 'race'] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

const KEYS: Record<Exclude<SessionKind, 'race'>, string> = {
  fp1: 'FirstPractice',
  fp2: 'SecondPractice',
  fp3: 'ThirdPractice',
  sprintQuali: 'SprintQualifying',
  sprint: 'Sprint',
  quali: 'Qualifying',
};

export interface Session {
  kind: SessionKind;
  /** Epoch ms. */
  start: number;
  /** False when Jolpica gives the day only (old seasons, or times not set yet): `start` is then noon UTC. */
  timed: boolean;
}

export interface Race {
  season: number;
  round: number;
  /** As Jolpica writes them, in English: "Abu Dhabi Grand Prix", "Yas Marina Circuit". */
  name: string;
  circuit: string;
  locality: string;
  country: string;
  /** The weekend's sessions, in time order, the race last. */
  sessions: Session[];
}

export interface Schedule {
  season: number;
  races: Race[];
}

interface ErgastWhen {
  date?: string;
  time?: string;
}

function when(w: ErgastWhen | undefined): { start: number; timed: boolean } | null {
  if (!w?.date || !/^\d{4}-\d{2}-\d{2}$/.test(w.date)) return null;
  const timed = !!w.time && /^\d{2}:\d{2}(:\d{2})?Z?$/.test(w.time);
  const start = Date.parse(`${w.date}T${timed ? w.time!.replace(/Z?$/, 'Z') : '12:00:00Z'}`);
  return Number.isFinite(start) ? { start, timed } : null;
}

const int = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const mr = (j: unknown) => (j as { MRData?: Record<string, unknown> } | null)?.MRData;

/** A season's calendar from `/{season}.json`; an empty one (the next season not out yet) has no races. */
export function parseSchedule(j: unknown): Schedule | null {
  const table = mr(j)?.RaceTable as { season?: string; Races?: Record<string, unknown>[] } | undefined;
  if (!table || !Array.isArray(table.Races)) return null;
  const races: Race[] = [];
  for (const r of table.Races) {
    const race = when(r as ErgastWhen);
    const circuit = r.Circuit as { circuitName?: string; Location?: { locality?: string; country?: string } } | undefined;
    if (!race || typeof r.raceName !== 'string') continue;
    const sessions: Session[] = [];
    for (const [kind, key] of Object.entries(KEYS) as [SessionKind, string][]) {
      const s = when(r[key] as ErgastWhen | undefined);
      if (s) sessions.push({ kind, ...s });
    }
    sessions.push({ kind: 'race', ...race });
    sessions.sort((a, b) => a.start - b.start || SESSION_KINDS.indexOf(a.kind) - SESSION_KINDS.indexOf(b.kind));
    races.push({
      season: int(r.season),
      round: int(r.round),
      name: r.raceName,
      circuit: circuit?.circuitName ?? '',
      locality: circuit?.Location?.locality ?? '',
      country: circuit?.Location?.country ?? '',
      sessions,
    });
  }
  races.sort((a, b) => a.round - b.round);
  return { season: int(table.season) || (races[0]?.season ?? 0), races };
}

export interface DriverRow {
  pos: number;
  /** Three letters ("VER"), or the family name's first three when there is none. */
  code: string;
  given: string;
  family: string;
  /** The team of their latest race. */
  team: string;
  points: number;
  wins: number;
}

export interface TeamRow {
  pos: number;
  name: string;
  points: number;
  wins: number;
}

export interface Standings<R> {
  season: number;
  /** After which round. */
  round: number;
  rows: R[];
}

function standingsList(j: unknown): { season: number; round: number; list: Record<string, unknown> } | null {
  const t = mr(j)?.StandingsTable as { season?: string; round?: string; StandingsLists?: Record<string, unknown>[] } | undefined;
  const list = t?.StandingsLists?.[0];
  if (!t || !list) return null;
  return { season: int(list.season ?? t.season), round: int(list.round ?? t.round), list };
}

/** The drivers' standings, from `/{season}/driverStandings.json`. */
export function parseDrivers(j: unknown): Standings<DriverRow> | null {
  const s = standingsList(j);
  const rows = s?.list.DriverStandings;
  if (!s || !Array.isArray(rows)) return null;
  return {
    season: s.season,
    round: s.round,
    rows: rows.map((r: Record<string, any>, i) => {
      const d = (r.Driver ?? {}) as Record<string, string>;
      const teams = Array.isArray(r.Constructors) ? r.Constructors : [];
      const family = d.familyName ?? '';
      return {
        // A driver with no position (excluded, as in 1997) goes last, in the order given.
        pos: int(r.position) || i + 1,
        code: d.code || family.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(),
        given: d.givenName ?? '',
        family,
        team: (teams[teams.length - 1] as { name?: string } | undefined)?.name ?? '',
        points: int(r.points),
        wins: int(r.wins),
      };
    }),
  };
}

/** The constructors' standings, from `/{season}/constructorStandings.json`. */
export function parseTeams(j: unknown): Standings<TeamRow> | null {
  const s = standingsList(j);
  const rows = s?.list.ConstructorStandings;
  if (!s || !Array.isArray(rows)) return null;
  return {
    season: s.season,
    round: s.round,
    rows: rows.map((r: Record<string, any>, i) => ({ pos: int(r.position) || i + 1, name: (r.Constructor as { name?: string } | undefined)?.name ?? '', points: int(r.points), wins: int(r.wins) })),
  };
}
