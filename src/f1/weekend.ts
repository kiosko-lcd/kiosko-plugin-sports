/**
 * Where the season stands at a moment: the session on now, the next one,
 * the next race weekend, whether the season is over. Plain functions of the
 * calendar and the time, so a widget can work it out at every paint without
 * asking anything again.
 */
import type { Race, Session, SessionKind } from './jolpica.ts';

const MIN = 60_000;

/** How long a session is taken to last, from its start: a race two hours, practice and qualifying one. */
export const SESSION_MS: Record<SessionKind, number> = {
  fp1: 60 * MIN,
  fp2: 60 * MIN,
  fp3: 60 * MIN,
  sprintQuali: 45 * MIN,
  sprint: 60 * MIN,
  quali: 60 * MIN,
  race: 120 * MIN,
};

export const endOf = (s: Session) => s.start + SESSION_MS[s.kind];
export const raceOf = (r: Race): Session => r.sessions.find((s) => s.kind === 'race') ?? r.sessions[r.sessions.length - 1]!;

/** The race weekend on now or next: the first whose race hasn't ended. */
export function nextRace(races: readonly Race[], now: number): Race | undefined {
  return races.find((r) => endOf(raceOf(r)) > now);
}

/** The session on now (only those with a known time). */
export function liveSession(race: Race | undefined, now: number): Session | undefined {
  return race?.sessions.find((s) => s.timed && s.start <= now && now < endOf(s));
}

/** The next session to start. */
export function nextSession(race: Race | undefined, now: number): Session | undefined {
  return race?.sessions.find((s) => s.start > now);
}

/** The last race that has ended (an hour after, when its results are usually in). */
export function lastFinished(races: readonly Race[], now: number, afterMs = 0): Race | undefined {
  let last: Race | undefined;
  for (const r of races) if (endOf(raceOf(r)) + afterMs <= now) last = r;
  return last;
}

/** The moment the last race or sprint ended, for asking the standings again after it. */
export function lastResultAt(races: readonly Race[], now: number, afterMs = 0): number {
  let at = 0;
  for (const r of races) for (const s of r.sessions) if ((s.kind === 'race' || s.kind === 'sprint') && endOf(s) + afterMs <= now) at = Math.max(at, endOf(s) + afterMs);
  return at;
}
