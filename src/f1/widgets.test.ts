import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderWidget, widgetState } from '@kiosko/sdk/testing';
import { season2026 } from '../test-helpers.ts';
import { f1Next, stateOf } from './next.ts';
import { F1, type F1Data } from './source.ts';
import { f1Standings, tableOf } from './standings.ts';

const at = (iso: string) => Date.parse(iso);
const season = season2026();
const src = (d: F1Data) => ({ [F1]: d });
const SIZES = [
  { w: 200, h: 90 },
  { w: 480, h: 240 },
  { w: 320, h: 240 },
  { w: 1920, h: 462 },
  { w: 180, h: 640 },
  { w: 600, h: 800 },
];

test('Saturday in Abu Dhabi: qualifying next, then the race; the countdown in the screen’s words', () => {
  const now = at('2026-12-05T12:00:00Z');
  assert.equal(stateOf(season, now, 'session')!.target!.kind, 'quali');
  assert.equal(stateOf(season, now, 'race')!.target!.kind, 'race');
  const r = renderWidget(f1Next, { sources: src(season), now, size: { w: 480, h: 240 }, options: { countdownTo: 'session' } });
  assert.ok(r.texts.includes('Abu Dhabi Grand Prix'), r.texts.join(' | '));
  assert.ok(r.texts.includes('2 h 00'), r.texts.join(' | '));
  assert.ok(r.texts.some((t) => /Round 23 of 23/.test(t)));
  assert.ok(r.texts.includes('Jolpica F1 · CC BY-NC-SA 4.0'));
  const es = renderWidget(f1Next, { sources: src(season), now, size: { w: 480, h: 240 }, locale: 'es', options: { countdownTo: 'race' } });
  assert.ok(es.texts.some((t) => t.startsWith('Carrera · dom')), es.texts.join(' | '));
});

test('during a session, “Live now”; during the race the tile is kept (urgent)', () => {
  const quali = at('2026-12-05T14:20:00Z');
  const r = renderWidget(f1Next, { sources: src(season), now: quali, size: { w: 480, h: 240 } });
  assert.ok(r.texts.includes('Live now') && r.texts.includes('Qualifying'), r.texts.join(' | '));
  assert.equal(widgetState(f1Next, 'urgent', { sources: src(season), now: quali }), false);
  assert.equal(widgetState(f1Next, 'urgent', { sources: src(season), now: at('2026-12-06T13:30:00Z') }), true);
});

test('the season over: the champion, and that the next calendar isn’t out; idle', () => {
  const now = at('2026-12-07T19:00:00Z');
  const d = { ...season, nextSeason: { season: 2027, races: [] } };
  const r = renderWidget(f1Next, { sources: src(d), now, size: { w: 480, h: 240 } });
  assert.ok(r.texts.includes('Season 2026 is over'), r.texts.join(' | '));
  assert.ok(r.texts.includes('Andrea Kimi Antonelli'));
  assert.ok(r.texts.some((t) => t.includes('2027 calendar')));
  assert.equal(widgetState(f1Next, 'idle', { sources: src(d), now }), true);
});

test('once the next calendar is out: a countdown to its first race', () => {
  const next = season.races.map((r) => ({ ...r, season: 2027, sessions: r.sessions.map((s) => ({ ...s, start: s.start + 364 * 86_400_000 })) }));
  const now = at('2026-12-07T19:00:00Z');
  const st = stateOf({ ...season, nextSeason: { season: 2027, races: next } }, now, 'race')!;
  assert.equal(st.race!.season, 2027);
  assert.equal(st.race!.round, 1);
  assert.equal(st.rounds, 23);
  assert.equal(st.target!.kind, 'race');
});

test('every size, from a small tile to a bar and a Kindle page: nothing painted outside, the credit always', () => {
  for (const [w, now] of [
    [f1Next, at('2026-12-05T12:00:00Z')],
    [f1Next, at('2026-12-05T14:20:00Z')],
    [f1Next, at('2026-12-07T19:00:00Z')],
    [f1Standings, at('2026-12-07T19:00:00Z')],
  ] as const) {
    for (const size of SIZES) {
      for (const locale of size.w === 200 ? ['en', 'es', 'de', 'zh-CN', 'zh-TW'] : ['de', 'zh-TW']) {
        const r = renderWidget(w as typeof f1Next, { sources: src(season), now, size, locale, theme: size.w === 600 ? 'ink' : 'midnight' });
        const what = `${w.id} ${size.w}×${size.h} ${locale} ${new Date(now).toISOString()}`;
        assert.equal(r.error, undefined, what);
        assert.equal(r.outside, 0, what);
        assert.ok(r.texts.some((t) => t.startsWith('Jolpica F1')), `${what}: ${r.texts.join(' | ')}`);
      }
    }
  }
});

test('standings: final ones after the last round, “after round n” before; the followed driver picked out, and shown when further down', () => {
  const now = at('2026-12-07T19:00:00Z');
  const t = tableOf(season, 'drivers', 'COL', now)!;
  assert.equal(t.final, true);
  assert.equal(t.rows.find((r) => r.followed)!.name, 'Colapinto');
  const mid = tableOf({ ...season, drivers: { ...season.drivers!, round: 10 } }, 'drivers', '', at('2026-06-01T00:00:00Z'))!;
  assert.equal(mid.final, false);
  const r = renderWidget(f1Standings, { sources: src(season), now, size: { w: 360, h: 200 }, options: { follow: 'COL' } });
  assert.ok(r.texts.includes('Colapinto'), 'the followed one at the foot');
  assert.ok(r.texts.includes('Antonelli'));
  assert.ok(r.texts.some((t) => /final 2026/i.test(t)), r.texts.join(' | '));
  // A driver followed in the constructors' table picks out their team.
  assert.equal(tableOf(season, 'teams', 'HAM', now)!.rows.find((r) => r.followed)!.name, 'Ferrari');
  // As many rows as asked.
  const three = renderWidget(f1Standings, { sources: src(season), now, size: { w: 360, h: 300 }, options: { rows: 3 } });
  assert.ok(three.texts.includes('Russell') && !three.texts.includes('Norris'), three.texts.join(' | '));
  // The ones left out are counted, never cut in silence.
  const n = season.drivers!.rows.length - 3;
  assert.ok(three.texts.includes(`+${n} more`), three.texts.join(' | '));
  const small = renderWidget(f1Standings, { sources: src(season), now, size: { w: 320, h: 240 } });
  assert.ok(small.texts.some((t) => /^\+\d+ more$/.test(t)), small.texts.join(' | '));
  const all = renderWidget(f1Standings, { sources: src(season), now, size: { w: 600, h: 1200 } });
  assert.ok(!all.texts.some((t) => /more$/.test(t)), 'all of them fit: no line');
});

test('no standings yet: empty, so the tile shows something else', () => {
  const { drivers: _d, teams: _t, ...none } = season;
  assert.equal(widgetState(f1Standings, 'empty', { sources: src(none) }), true);
  assert.equal(widgetState(f1Standings, 'empty', { sources: src(season) }), false);
});

test('a season with no races yet (its calendar not out): said so, with last season’s champion; never “is over”', () => {
  const now = at('2027-01-02T10:00:00Z');
  const d: F1Data = { season: 2027, races: [], ...(season.drivers ? { drivers: season.drivers } : {}) };
  const r = renderWidget(f1Next, { sources: src(d), now, size: { w: 480, h: 240 } });
  assert.ok(r.texts.includes('The 2027 calendar isn’t out yet'), r.texts.join(' | '));
  assert.ok(r.texts.includes('Champion 2026') && r.texts.includes('Andrea Kimi Antonelli'), r.texts.join(' | '));
  assert.ok(!r.texts.some((t) => /is over/.test(t)));
  const redraw = f1Next.redraw as (ctx: { sources: Record<string, unknown>; now: number }) => unknown;
  assert.equal(redraw({ sources: src(d), now }), 'never', 'nothing changes between seasons but the data');
  assert.equal(redraw({ sources: src(season), now: at('2026-12-05T12:00:00Z') }), 'minute');
});

test('a session with no time yet counts whole days to its day, as Jolpica writes it, not to a made-up noon', () => {
  const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
  const race = { ...season.races[0]!, season: 2027, sessions: [{ kind: 'fp1' as const, start: day('2027-03-12'), timed: false }, { kind: 'race' as const, start: day('2027-03-14'), timed: false }] };
  const d: F1Data = { season: 2027, races: [race] };
  const texts = (iso: string) => renderWidget(f1Next, { sources: src(d), now: at(iso), size: { w: 480, h: 240 }, options: { countdownTo: 'race' } }).texts;
  assert.ok(texts('2026-12-12T15:59:00Z').includes('92 d'), texts('2026-12-12T15:59:00Z').join(' | '));
  assert.ok(!texts('2026-12-12T15:59:00Z').some((t) => / h$/.test(t)));
  assert.ok(texts('2027-03-13T12:00:00Z').includes('1 d'));
  assert.ok(texts('2027-03-14T08:00:00Z').includes('Today'), texts('2027-03-14T08:00:00Z').join(' | '));
});
