/**
 * What the gallery, the store and docs/ show: a race weekend made up around
 * the moment it is painted (the first round of a season, on its Saturday,
 * qualifying a couple of hours away) and, as the standings, the real final
 * ones of 2026 as Jolpica gave them (the top twelve drivers, every team).
 */
import type { DriverRow, Race, Session, TeamRow } from './jolpica.ts';
import type { F1Data } from './source.ts';

const H = 3_600_000;

const DRIVERS: [string, string, string, string, number, number][] = [
  ['ANT', 'Andrea Kimi', 'Antonelli', 'Mercedes', 442, 10],
  ['VER', 'Max', 'Verstappen', 'Red Bull', 341, 5],
  ['RUS', 'George', 'Russell', 'Mercedes', 294, 3],
  ['NOR', 'Lando', 'Norris', 'McLaren', 284, 3],
  ['HAM', 'Lewis', 'Hamilton', 'Ferrari', 283, 1],
  ['LEC', 'Charles', 'Leclerc', 'Ferrari', 262, 1],
  ['PIA', 'Oscar', 'Piastri', 'McLaren', 200, 0],
  ['HAD', 'Isack', 'Hadjar', 'Red Bull', 130, 0],
  ['LAW', 'Liam', 'Lawson', 'Red Bull', 91, 0],
  ['GAS', 'Pierre', 'Gasly', 'Alpine F1 Team', 54, 0],
  ['LIN', 'Arvid', 'Lindblad', 'RB F1 Team', 38, 0],
  ['COL', 'Franco', 'Colapinto', 'Alpine F1 Team', 35, 0],
];

const TEAMS: [string, number, number][] = [
  ['Mercedes', 736, 13],
  ['Ferrari', 545, 2],
  ['Red Bull', 485, 5],
  ['McLaren', 484, 3],
  ['RB F1 Team', 116, 0],
  ['Alpine F1 Team', 89, 0],
  ['Haas F1 Team', 32, 0],
  ['Audi', 29, 0],
  ['Williams', 16, 0],
  ['Aston Martin', 7, 0],
  ['Cadillac F1 Team', 0, 0],
];

/** The first rounds' names; the rest of a 23-round season is made of these again (only the first is painted). */
const PLACES: [string, string, string, string][] = [
  ['Australian Grand Prix', 'Albert Park Grand Prix Circuit', 'Melbourne', 'Australia'],
  ['Chinese Grand Prix', 'Shanghai International Circuit', 'Shanghai', 'China'],
  ['Japanese Grand Prix', 'Suzuka Circuit', 'Suzuka', 'Japan'],
];

export function demoF1(now: number): F1Data {
  // Saturday: practice done, qualifying in 2 h 15, the race tomorrow.
  const quali = Math.floor(now / 60_000) * 60_000 + 2.25 * H;
  const season = 2027;
  const weekend = (round: number, q: number): Race => {
    const [name, circuit, locality, country] = PLACES[(round - 1) % PLACES.length]!;
    const s = (kind: Session['kind'], start: number): Session => ({ kind, start, timed: true });
    return {
      season,
      round,
      name,
      circuit,
      locality,
      country,
      sessions: [s('fp1', q - 28.5 * H), s('fp2', q - 25 * H), s('fp3', q - 3.5 * H), s('quali', q), s('race', q + 23 * H)],
    };
  };
  const races = Array.from({ length: 23 }, (_, i) => weekend(i + 1, quali + i * 14 * 24 * H));
  return {
    season,
    races,
    drivers: { season: 2026, round: 23, rows: DRIVERS.map(([code, given, family, team, points, wins], i): DriverRow => ({ pos: i + 1, code, given, family, team, points, wins })) },
    teams: { season: 2026, round: 23, rows: TEAMS.map(([name, points, wins], i): TeamRow => ({ pos: i + 1, name, points, wins })) },
  };
}
