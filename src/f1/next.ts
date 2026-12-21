/**
 * The next Grand Prix: its name and place, a countdown to the next session
 * (or to the race) and the weekend's sessions at the screen's local time.
 * During a session, "Live now"; once the season is over, its champion and
 * the next season's first race when its calendar is out.
 */
import { defineWidget, t, type Graphics, type RenderContext } from '@kiosko/sdk';
import { dayTime, drawCredit, fill, shortDate } from '../draw.ts';
import { L } from '../i18n.ts';
import type { Race, Session } from './jolpica.ts';
import { demoF1 } from './demo.ts';
import { F1, type F1Data } from './source.ts';
import { liveSession, nextRace, nextSession, raceOf } from './weekend.ts';
import { SESSION_NAMES, SESSION_SHORT, W } from './words.ts';

export const CREDIT = ['Jolpica F1 · CC BY-NC-SA 4.0', 'Jolpica F1'];

const options = t.object({
  countdownTo: t.enum(['session', 'race'] as const, {
    default: 'session',
    label: L('Count down to', 'Cuenta atrás hasta', 'Countdown bis', '倒计时目标', '倒數目標'),
    labels: {
      session: L('The next session', 'La próxima sesión', 'Zur nächsten Session', '下一节', '下一節'),
      race: L('The race', 'La carrera', 'Zum Rennen', '正赛', '正賽'),
    },
  }),
  showSessions: t.boolean({
    default: true,
    label: L('Show the weekend’s sessions', 'Mostrar las sesiones del fin de semana', 'Sessions des Wochenendes zeigen', '显示周末各节', '顯示週末各節'),
    help: L('At this screen’s local time, where there is room.', 'A la hora local de esta pantalla, donde haya sitio.', 'In der Ortszeit dieses Bildschirms, wo Platz ist.', '按本屏幕的当地时间，有空间时显示。', '按本螢幕的當地時間，有空間時顯示。'),
  }),
});

export const dataOf = (sources: Record<string, unknown>) => sources[F1] as F1Data | undefined;

export interface Now {
  race?: Race;
  rounds: number;
  live?: Session;
  target?: Session;
  /** The season is over and the next one's calendar isn't out. */
  over: boolean;
}

/** What the widget shows at `now`. */
export function stateOf(d: F1Data | undefined, now: number, to: 'session' | 'race'): Now | undefined {
  if (!d) return undefined;
  const inSeason = nextRace(d.races, now);
  const race = inSeason ?? nextRace(d.nextSeason?.races ?? [], now);
  const rounds = inSeason ? d.races.length : (d.nextSeason?.races.length ?? 0);
  if (!race) return { rounds: 0, over: true };
  const live = liveSession(race, now);
  const target = live ? undefined : to === 'race' ? raceOf(race) : nextSession(race, now);
  return { race, rounds, ...(live ? { live } : {}), ...(target ? { target } : {}), over: false };
}

type Ctx = RenderContext<typeof options.default, unknown>;
type Font = { size: number; family: string; color: string; smallCaps?: boolean; tracking?: number; ink?: boolean };

/** A line cut to fit `w`, placed and measured by its ink: a big bold "Q" or "J" can paint before its origin, past the tile's edge. */
function line(g: Graphics, ctx: Ctx, text: string, x: number, y: number, w: number, font: Font): void {
  const f = { ...font, ink: true };
  ctx.kit.drawTracked(g, ctx.kit.truncate(g, text, w, f), x, y, f);
}

const DAY = 86_400_000;

/**
 * How long until a session. One with no time yet (Jolpica gives only its day) in whole days, counted
 * from today to the day as Jolpica writes it: "92 d", never "92 d 4 h" from a made-up noon.
 */
export function untilText(ctx: Pick<Ctx, 'fmt' | 'now' | 't'>, s: Session): string {
  if (s.timed) return ctx.fmt.duration(s.start - ctx.now, { round: 'up' });
  const day = new Date(s.start);
  const today = new Date(ctx.now);
  const days = Math.round((Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / DAY);
  return days >= 1 ? ctx.fmt.duration(days * DAY, { compact: true }) : ctx.t(W.today);
}

const whenOf = (ctx: Ctx, s: Session) => (s.timed ? dayTime(ctx, s.start) : shortDate(ctx, s.start));

/** Whether the sessions go one in two lines (the name, then its time) in `w`: a narrow column. */
function stackedIn(g: Graphics, ctx: Ctx, race: Race, w: number, size: number): boolean {
  const timeW = Math.max(...race.sessions.map((s) => ctx.kit.measureTracked(g, whenOf(ctx, s), { size, family: ctx.theme.fonts.sansBold })));
  const shortest = Math.max(...race.sessions.map((s) => ctx.kit.measureTracked(g, ctx.t(SESSION_SHORT[s.kind]), { size, family: ctx.theme.fonts.sansBold })));
  return w - timeW - size * 0.8 < shortest;
}

/** Height the sessions take at `size`. */
const sessionsHeight = (g: Graphics, ctx: Ctx, race: Race, w: number, size: number) => race.sessions.length * size * (stackedIn(g, ctx, race, w, size) ? 2.5 : 1.4);

/** The sessions, one a line (or two, in a narrow column): past ones faint, the one on or next picked out. */
function drawSessions(g: Graphics, ctx: Ctx, race: Race, x: number, top: number, w: number, size: number, focus: Session | undefined): void {
  const { theme, now } = ctx;
  const stacked = stackedIn(g, ctx, race, w, size);
  const timeW = stacked ? 0 : Math.max(...race.sessions.map((s) => ctx.kit.measureTracked(g, whenOf(ctx, s), { size, family: theme.fonts.sansBold })));
  const gap = size * 0.8;
  const longest = Math.max(...race.sessions.map((s) => ctx.kit.measureTracked(g, ctx.t(SESSION_NAMES[s.kind]), { size, family: theme.fonts.sansBold })));
  const short = (stacked ? w : w - timeW - gap) < longest;
  race.sessions.forEach((s, i) => {
    const y = top + size * (1 + i * (stacked ? 2.5 : 1.4));
    const past = s.start + 30 * 60_000 < now && s !== focus;
    const on = s === focus;
    const color = on ? theme.colors.accent : past ? theme.colors.inkFaint : theme.colors.ink;
    const family = on ? theme.fonts.sansBold : theme.fonts.sans;
    const name = ctx.t((short ? SESSION_SHORT : SESSION_NAMES)[s.kind]);
    if (stacked) {
      line(g, ctx, name, x, y, w, { size, family, color });
      line(g, ctx, whenOf(ctx, s), x, y + size * 1.15, w, { size: Math.round(size * 0.85), family: theme.fonts.sans, color: on ? color : theme.colors.inkDim });
    } else {
      line(g, ctx, whenOf(ctx, s), x, y, timeW + 1, { size, family, color: on ? color : theme.colors.inkDim });
      line(g, ctx, name, x + timeW + gap, y, w - timeW - gap, { size, family, color });
    }
  });
}

function render(g: Graphics, ctx: Ctx): void {
  const d = dataOf(ctx.sources);
  const st = stateOf(d, ctx.now, ctx.options.countdownTo);
  if (!d || !st) return;
  const { box, kit, theme } = ctx;
  const foot = drawCredit(g, ctx, CREDIT);
  const room = box.h - foot;
  const ink = theme.colors.ink;
  const dim = theme.colors.inkDim;

  if (st.over || !st.race) {
    // Between seasons: who won it, and that the next calendar isn't out; the lines centred.
    // A season with no races yet (its calendar not out, and the last one unknown): that, and last season's champion.
    const awaiting = !d.races.length;
    const champSeason = awaiting ? d.season - 1 : d.season;
    const champ = d.drivers && d.drivers.season === champSeason && (awaiting || d.drivers.round >= d.races.length) ? d.drivers.rows[0] : undefined;
    const s = Math.round(Math.max(9, Math.min(22, room * 0.08)));
    const over = fill(ctx.t(awaiting ? W.noCalendar : W.seasonOver), { season: d.season });
    const headFont = { size: Math.round(Math.max(12, Math.min(48, room * 0.18))), family: theme.fonts.sansBold, color: ink, ink: true };
    headFont.size = Math.min(headFont.size, kit.fitSize(g, over, box.w, headFont, 10));
    // Each line with how much it matters (the least first to go).
    const lines: [string, Font, number, number][] = [[over, headFont, headFont.size * 1.5, 0]];
    if (champ) {
      const nameFont = { size: Math.round(Math.max(11, Math.min(44, room * 0.16))), family: theme.fonts.sansBold, color: theme.colors.accent, ink: true };
      nameFont.size = Math.min(nameFont.size, kit.fitSize(g, `${champ.given} ${champ.family}`, box.w, nameFont, 10));
      lines.push([awaiting ? `${ctx.t(W.champion)} ${champSeason}` : ctx.t(W.champion), { size: s, family: theme.fonts.sans, color: dim, smallCaps: true, tracking: 0.5 }, s * 1.4, 2]);
      lines.push([`${champ.given} ${champ.family}`, nameFont, nameFont.size * 1.2, 1]);
      lines.push([champ.team, { size: s, family: theme.fonts.sans, color: dim }, s * 1.9, 3]);
    }
    if (!awaiting) lines.push([fill(ctx.t(W.noCalendar), { season: d.season + 1 }), { size: s, family: theme.fonts.sans, color: theme.colors.inkFaint }, s * 1.4, 4]);
    // Whatever doesn't fit goes, the least needed first.
    while (lines.length > 1 && lines.reduce((a, l) => a + l[2], 0) > room) {
      const least = Math.max(...lines.map((l) => l[3]));
      lines.splice(lines.findIndex((l) => l[3] === least), 1);
    }
    let y = box.y + Math.max(0, (room - lines.reduce((a, l) => a + l[2], 0)) / 2);
    for (const [text, font, h] of lines) {
      line(g, ctx, text, box.x, y + font.size * 0.95, box.w, font);
      y += h;
    }
    return;
  }

  const race = st.race;
  const wide = box.w >= box.h * 1.8 && box.w >= 420;
  const sessionsCol = ctx.options.showSessions && wide;
  const leftW = sessionsCol ? Math.round(box.w * 0.56) : box.w;

  // Sizes from the height; the parts that don't fit are left out, the least needed first.
  const hs = Math.round(Math.max(9, Math.min(20, room * 0.065)));
  let ns = Math.round(Math.max(12, Math.min(60, room * 0.13)));
  const nameFont = { size: ns, family: theme.fonts.sansBold, color: ink, ink: true };
  ns = nameFont.size = Math.max(10, Math.min(ns, kit.fitSize(g, race.name, leftW, nameFont, 10)));
  const ps = Math.round(Math.max(9, Math.min(28, ns * 0.55)));
  const ls = Math.round(Math.max(9, Math.min(28, room * 0.07)));
  let vs = Math.round(Math.max(14, Math.min(170, room * 0.28)));
  const rs = Math.round(Math.max(9, Math.min(30, room * 0.062)));
  const parts = { head: hs * 1.6, place: ps * 1.5, label: ls * 1.5, sessions: ctx.options.showSessions && !wide ? sessionsHeight(g, ctx, race, box.w, rs) + rs * 0.6 : 0 };
  const need = () => parts.head + ns * 1.25 + parts.place + parts.label + vs * 1.1 + parts.sessions;
  for (const k of ['sessions', 'place', 'head', 'label'] as const) if (need() > room) parts[k] = 0;
  if (need() > room) vs = Math.max(12, Math.floor((room - ns * 1.25) / 1.1));

  let y = box.y;
  if (parts.head) {
    const n = race.round;
    const roundText = st.rounds ? fill(ctx.t(W.round), { n, of: st.rounds }) : `${race.season}`;
    const font = { size: hs, family: theme.fonts.sans, color: dim, smallCaps: true, tracking: 0.6 };
    const text = kit.measureTracked(g, `F1 · ${roundText}`, font) <= leftW ? `F1 · ${roundText}` : `F1 · ${fill(ctx.t(W.roundShort), { n, of: st.rounds })}`;
    line(g, ctx, text, box.x, y + hs, leftW, font);
    y += parts.head;
  }
  line(g, ctx, race.name, box.x, y + ns * 0.95, leftW, nameFont);
  y += ns * 1.25;
  if (parts.place) {
    const font = { size: ps, family: theme.fonts.sans, color: dim };
    const where = [race.locality, race.country].filter(Boolean).join(', ');
    const full = [race.circuit, where].filter(Boolean).join(' · ');
    line(g, ctx, kit.measureTracked(g, full, font) <= leftW ? full : where, box.x, y + ps, leftW, font);
    y += parts.place;
  }
  // The countdown (or what is on now).
  const valueFont = { size: vs, family: theme.fonts.sansBold, color: theme.colors.accent, ink: true };
  if (st.live) {
    if (parts.label) {
      line(g, ctx, ctx.t(W.live), box.x, y + ls * 1.1, leftW, { size: ls, family: theme.fonts.sansBold, color: theme.colors.alert, smallCaps: true, tracking: 0.6 });
      y += parts.label;
    }
    const text = ctx.t(SESSION_NAMES[st.live.kind]);
    valueFont.size = Math.min(vs, kit.fitSize(g, text, leftW, valueFont, 10));
    line(g, ctx, text, box.x, y + valueFont.size * 0.95, leftW, valueFont);
  } else if (st.target) {
    if (parts.label) {
      const when = st.target.timed ? dayTime(ctx, st.target.start) : shortDate(ctx, st.target.start);
      line(g, ctx, `${ctx.t(SESSION_NAMES[st.target.kind])} · ${when}`, box.x, y + ls * 1.1, leftW, { size: ls, family: theme.fonts.sans, color: dim });
      y += parts.label;
    }
    const text = untilText(ctx, st.target);
    valueFont.size = Math.min(vs, kit.fitSize(g, text, leftW, valueFont, 10));
    line(g, ctx, text, box.x, y + valueFont.size * 0.95, leftW, valueFont);
  }
  y += vs * 1.1;
  const focus = st.live ?? nextSession(race, ctx.now);
  if (sessionsCol) {
    const x = box.x + leftW + box.w * 0.04;
    const w = box.x + box.w - x;
    // As big as the column lets it be, in height and in width.
    const at100 = (text: string) => kit.measureTracked(g, text, { size: 100, family: theme.fonts.sansBold });
    const widest = Math.max(...race.sessions.map((s) => at100(whenOf(ctx, s)))) + 80 + Math.min(...[SESSION_NAMES, SESSION_SHORT].map((names) => Math.max(...race.sessions.map((s) => at100(ctx.t(names[s.kind]))))));
    let size = Math.floor(Math.max(9, Math.min(40, room / (race.sessions.length * 1.4 + 0.4), (100 * w) / widest)));
    // Rounding can tip it over into two lines a session: smaller, until it fits.
    while (size > 9 && (stackedIn(g, ctx, race, w, size) || sessionsHeight(g, ctx, race, w, size) > room)) size--;
    const h = sessionsHeight(g, ctx, race, w, size);
    drawSessions(g, ctx, race, x, box.y + Math.max(0, (room - h) / 2) - size * 0.2, w, size, focus);
  } else if (parts.sessions) {
    drawSessions(g, ctx, race, box.x, y + rs * 0.2, box.w, rs, focus);
  }
}

export const f1Next = defineWidget({
  id: 'f1-next',
  name: L('F1: next Grand Prix', 'F1: próximo Gran Premio', 'F1: nächster Grand Prix', 'F1：下一站大奖赛', 'F1：下一站大獎賽'),
  description: L(
    'The next Formula 1 Grand Prix: a countdown to its next session (or to the race) and the weekend’s sessions at your local time; "Live now" during one. Between seasons, the champion. Grand Prix and circuit names as Jolpica writes them, in English.',
    'El próximo Gran Premio de Fórmula 1: cuenta atrás hasta su próxima sesión (o hasta la carrera) y las sesiones del fin de semana a tu hora; «En directo» durante una. Entre temporadas, el campeón. Los nombres de Grandes Premios y circuitos, como los escribe Jolpica, en inglés.',
    'Der nächste Formel-1-Grand-Prix: ein Countdown bis zur nächsten Session (oder zum Rennen) und die Sessions des Wochenendes in deiner Ortszeit; „Jetzt live“ während einer. Zwischen den Saisons der Weltmeister. Namen von Grands Prix und Strecken wie bei Jolpica, auf Englisch.',
    '下一站一级方程式大奖赛：距下一节（或正赛）的倒计时，以及按当地时间显示的周末各节；进行中时显示“正在进行”。休赛期显示车手冠军。大奖赛和赛道名称沿用 Jolpica 的英文写法。',
    '下一站一級方程式大獎賽：距下一節（或正賽）的倒數，以及按當地時間顯示的週末各節；進行中時顯示「正在進行」。休賽期顯示車手冠軍。大獎賽和賽道名稱沿用 Jolpica 的英文寫法。',
  ),
  icon: 'flag',
  category: 'info',
  tags: ['f1', 'formula 1', 'motorsport', 'countdown', 'sports'],
  size: { min: { w: 200, h: 90 }, preferred: { w: 480, h: 240 } },
  options,
  sources: [F1],
  // Each minute for the countdown; between seasons nothing changes but the data.
  redraw: ({ sources, now }) => (stateOf(dataOf(sources), now, 'session')?.over ? 'never' : 'minute'),
  urgent: ({ sources, now }) => {
    const st = stateOf(dataOf(sources), now, 'session');
    return st?.live?.kind === 'race';
  },
  idle: ({ sources, now }) => !!stateOf(dataOf(sources), now, 'session')?.over,
  render,
  demo: ({ now }) => ({ sources: { [F1]: demoF1(now) } }),
});
