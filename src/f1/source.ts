/**
 * The F1 source, shared by every F1 widget: the season's calendar and both
 * standings, asked of Jolpica only when they can have changed. The calendar
 * twice a day; the standings an hour after a race or a sprint (and again
 * every half hour until the round shows, as Jolpica fills them in after the
 * race), and twice a day otherwise; the next season's calendar once a day
 * when the season is over. What it got is kept in its cache folder, so a
 * restart asks nothing that isn't due.
 */
import { createHttp, defineSource, HttpError, type HttpClient } from '@kiosko/sdk';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { L } from '../i18n.ts';
import { AGENT } from '../version.ts';
import { parseDrivers, parseSchedule, parseTeams, scheduleUrl, driversUrl, teamsUrl, type DriverRow, type Race, type Standings, type TeamRow } from './jolpica.ts';
import { demoF1 } from './demo.ts';
import { lastFinished, lastResultAt, nextRace } from './weekend.ts';
import { W } from './words.ts';

export const F1 = 'sports/f1';

export interface F1Data {
  /** The season of the calendar. */
  season: number;
  races: Race[];
  /** Once the season is over: the next one's calendar (no races until it is published). */
  nextSeason?: { season: number; races: Race[] };
  drivers?: Standings<DriverRow>;
  teams?: Standings<TeamRow>;
}

const HOUR = 3_600_000;
export const SCHEDULE_EVERY = 12 * HOUR;
export const STANDINGS_EVERY = 12 * HOUR;
export const NEXT_SEASON_EVERY = 24 * HOUR;
/** After a race or a sprint ends, before its results are asked. */
export const RESULTS_AFTER = HOUR;
/** While a finished round isn't in the standings yet. */
export const STANDINGS_RETRY = 30 * 60_000;
/** After a failure, before that part is asked again. */
export const RETRY_MS = 15 * 60_000;

interface Kept {
  data?: F1Data;
  /** When each part was last asked (or, after a failure, when it counts as asked so it is due again in a while). */
  asked: { schedule: number; standings: number; next: number };
  /** Why the last read failed while there was nothing to show: said again until the next try. */
  error?: string;
}

const fileOf = (dir: string) => join(dir, 'f1.json');

function readKept(dir: string): Kept {
  try {
    const k = JSON.parse(readFileSync(fileOf(dir), 'utf8')) as Kept;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    return {
      ...(k.data?.season && Array.isArray(k.data.races) ? { data: k.data } : {}),
      asked: { schedule: num(k.asked?.schedule), standings: num(k.asked?.standings), next: num(k.asked?.next) },
      ...(typeof k.error === 'string' ? { error: k.error } : {}),
    };
  } catch {
    return { asked: { schedule: 0, standings: 0, next: 0 } };
  }
}

function writeKept(dir: string, k: Kept): void {
  mkdirSync(dir, { recursive: true });
  const tmp = `${fileOf(dir)}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(k));
  renameSync(tmp, fileOf(dir));
}

let shared: HttpClient | undefined;
/** One polite client for the plugin (tests replace it). */
export const http = { get: (): HttpClient => (shared ??= createHttp({ agent: AGENT })), set: (h: HttpClient | undefined) => void (shared = h) };

const get = async (url: string, signal: AbortSignal | undefined) => (await http.get().json(url, { ...(signal ? { signal } : {}), maxBytes: 512 * 1024 })).data;

/** When a failed part may be asked again: in a while, or later if the service said so. */
function failedAt(err: unknown, now: number, every: number): number {
  const at = Math.max(now + RETRY_MS, err instanceof HttpError && err.retryAt ? err.retryAt : 0);
  return at - every;
}

/** What is due now, and asks it; the rest from the cache folder. Throws only when there is nothing at all to show. */
export async function readF1(cacheDir: string, now: number, signal?: AbortSignal): Promise<F1Data> {
  const kept = readKept(cacheDir);
  let data = kept.data;
  let firstError: unknown;
  const { asked } = kept;
  try {
    // The calendar. Even with nothing to show, not again before it is due: a failure waits its while.
    if (now - asked.schedule >= SCHEDULE_EVERY) {
      try {
        let s = parseSchedule(await get(scheduleUrl('current'), signal));
        if (!s || !s.season) throw new Error('Jolpica: no calendar in its answer');
        // From 1 January Jolpica's "current" is the new year, with no races until its calendar is
        // out: the season just over stays (its champion, its final standings), the new one awaited.
        if (!s.races.length && (!data || data.season < s.season)) {
          const awaited = s.season;
          if (!data || data.season !== awaited - 1) {
            const last = parseSchedule(await get(scheduleUrl(awaited - 1), signal));
            if (last?.season && last.races.length) s = last;
          } else s = { season: data.season, races: data.races };
          if (s.season === awaited - 1) {
            data = { ...(data?.season === s.season ? data : {}), season: s.season, races: s.races, nextSeason: { season: awaited, races: [] } };
            asked.next = now;
          }
        }
        if (data && data.season !== s.season) {
          // A new season: last season's standings and next-season calendar no longer apply.
          data = { season: s.season, races: s.races };
          asked.standings = 0;
          asked.next = 0;
        } else data = { ...data, season: s.season, races: s.races };
        asked.schedule = now;
      } catch (err) {
        firstError ??= err;
        asked.schedule = failedAt(err, now, SCHEDULE_EVERY);
      }
    }
    if (!data) {
      if (firstError) kept.error = firstError instanceof Error ? firstError.message : String(firstError);
      throw firstError ?? new Error(`${kept.error ?? 'Jolpica: nothing to show yet'} (asking again at ${new Date(asked.schedule + SCHEDULE_EVERY).toISOString()})`);
    }
    delete kept.error;
    // The standings.
    const finished = lastFinished(data.races, now, RESULTS_AFTER);
    const shown = data.drivers?.season === data.season ? data.drivers.round : 0;
    const behind = !!finished && shown < finished.round && now - asked.standings >= STANDINGS_RETRY;
    if (!data.drivers || now - asked.standings >= STANDINGS_EVERY || lastResultAt(data.races, now, RESULTS_AFTER) > asked.standings || behind) {
      try {
        let drivers = parseDrivers(await get(driversUrl(data.season), signal));
        // Before the first race of a season there are none yet: last season's final ones meanwhile.
        const of = drivers?.rows.length ? data.season : data.season - 1;
        if (of !== data.season) drivers = parseDrivers(await get(driversUrl(of), signal));
        const teams = parseTeams(await get(teamsUrl(of), signal));
        const { drivers: _d, teams: _t, ...rest } = data;
        data = { ...rest, ...(drivers?.rows.length ? { drivers } : {}), ...(teams?.rows.length ? { teams } : {}) };
        asked.standings = now;
      } catch (err) {
        firstError ??= err;
        asked.standings = failedAt(err, now, STANDINGS_EVERY);
      }
    }
    // The next season's calendar, once this one is over.
    if (!nextRace(data.races, now) && data.races.length) {
      if (!data.nextSeason || data.nextSeason.season !== data.season + 1 || (!data.nextSeason.races.length && now - asked.next >= NEXT_SEASON_EVERY) || now - asked.next >= NEXT_SEASON_EVERY * 7) {
        try {
          const s = parseSchedule(await get(scheduleUrl(data.season + 1), signal));
          data = { ...data, nextSeason: { season: data.season + 1, races: s?.races ?? [] } };
          asked.next = now;
        } catch (err) {
          firstError ??= err;
          asked.next = failedAt(err, now, NEXT_SEASON_EVERY);
        }
      }
    } else if (data.nextSeason) {
      const { nextSeason: _gone, ...rest } = data;
      data = rest;
    }
    return data;
  } finally {
    try {
      writeKept(cacheDir, { ...(data ? { data } : {}), asked, ...(kept.error ? { error: kept.error } : {}) });
    } catch {
      /* a cache that can't be written is only a cache */
    }
  }
}

export const f1Source = defineSource<any, F1Data>({
  id: 'f1',
  name: L('Formula 1', 'Fórmula 1', 'Formel 1', '一级方程式', '一級方程式'),
  description: L(
    'The Formula 1 season from Jolpica: the calendar with every session’s time, and the drivers’ and constructors’ standings. Asked only when they can have changed.',
    'La temporada de Fórmula 1 de Jolpica: el calendario con la hora de cada sesión y las clasificaciones de pilotos y constructores. Solo se pregunta cuando pueden haber cambiado.',
    'Die Formel-1-Saison von Jolpica: der Kalender mit der Zeit jeder Session und die Fahrer- und Konstrukteurswertung. Nur abgefragt, wenn sie sich geändert haben können.',
    '来自 Jolpica 的一级方程式赛季：含每节时间的赛历，以及车手和车队积分榜。只在可能变化时才查询。',
    '來自 Jolpica 的一級方程式賽季：含每節時間的賽曆，以及車手和車隊積分榜。只在可能變化時才查詢。',
  ),
  // Each read asks only what is due (most ask nothing): see readF1.
  intervalMs: 15 * 60_000,
  minIntervalMs: 5 * 60_000,
  timeoutMs: 60_000,
  read: (ctx) => readF1(ctx.cacheDir, ctx.now, ctx.signal),
  choices: {
    // Drivers by their three letters, then the teams by name.
    follow: (d, { t }) => [
      ...(d?.drivers?.rows ?? []).map((r) => ({ value: r.code, label: `${r.given} ${r.family}`, group: t(W.drivers) })),
      ...(d?.teams?.rows ?? []).map((r) => ({ value: r.name, label: r.name, group: t(W.teams) })),
    ],
  },
  demo: ({ now }) => demoF1(now),
});
