/**
 * The drivers' or the constructors' standings: position, name, points and,
 * where there is room, the team and the gap to the leader. As many rows as
 * fit (or as asked); the driver or team you follow picked out, and shown at
 * the foot when they are further down.
 */
import { defineWidget, drawMore, listLayout, listOptions, t, type Graphics, type RenderContext } from '@kiosko/sdk';
import { drawCredit, fill } from '../draw.ts';
import { L } from '../i18n.ts';
import { demoF1 } from './demo.ts';
import { CREDIT, dataOf } from './next.ts';
import { F1, type F1Data } from './source.ts';
import { nextRace } from './weekend.ts';
import { W } from './words.ts';

const options = t.object({
  table: t.enum(['drivers', 'teams'] as const, {
    default: 'drivers',
    label: L('Standings', 'Clasificación', 'Wertung', '积分榜', '積分榜'),
    labels: { drivers: W.drivers, teams: W.teams },
  }),
  ...listOptions(),
  follow: t.string({
    label: L('Driver or team you follow', 'Piloto o equipo al que sigues', 'Fahrer oder Team, dem du folgst', '关注的车手或车队', '關注的車手或車隊'),
    help: L(
      'Picked out in the table, and shown at its foot when further down. A driver’s three letters (VER) or a team’s name.',
      'Resaltado en la tabla, y mostrado al pie si está más abajo. Las tres letras de un piloto (VER) o el nombre de un equipo.',
      'In der Tabelle hervorgehoben und unten gezeigt, wenn weiter hinten. Die drei Buchstaben eines Fahrers (VER) oder der Name eines Teams.',
      '在表中突出显示；若排名靠后，则显示在表底。车手的三字母代码（VER）或车队名称。',
      '在表中突出顯示；若排名靠後，則顯示在表底。車手的三字母代碼（VER）或車隊名稱。',
    ),
    choices: { source: F1, list: 'follow' },
  }),
});

export interface Row {
  pos: number;
  name: string;
  /** Shorter, for narrow tiles: the three letters of a driver. */
  short: string;
  team?: string;
  points: number;
  followed: boolean;
}

export interface Table {
  rows: Row[];
  season: number;
  round: number;
  /** The season's last round is in: these are the final standings. */
  final: boolean;
  /** Rounds of that season. */
  rounds: number;
}

/** The rows of the table asked, with the followed ones marked. */
export function tableOf(d: F1Data | undefined, table: 'drivers' | 'teams', follow: string, now: number): Table | undefined {
  const s = table === 'drivers' ? d?.drivers : d?.teams;
  if (!d || !s?.rows.length) return undefined;
  const f = follow.trim().toLowerCase();
  // A driver followed in the constructors' table picks out their team.
  const team = f ? d.drivers?.rows.find((r) => r.code.toLowerCase() === f)?.team.toLowerCase() : undefined;
  const ofSeason = s.season === d.season;
  const rounds = ofSeason ? d.races.length : 0;
  const final = !ofSeason || (s.round >= d.races.length && !nextRace(d.races, now));
  const rows: Row[] =
    table === 'drivers'
      ? d.drivers!.rows.map((r) => ({ pos: r.pos, name: r.family, short: r.code, team: r.team, points: r.points, followed: !!f && (r.code.toLowerCase() === f || r.team.toLowerCase() === f || r.family.toLowerCase() === f) }))
      : d.teams!.rows.map((r) => ({ pos: r.pos, name: r.name, short: r.name, points: r.points, followed: !!f && (r.name.toLowerCase() === f || r.name.toLowerCase() === team) }));
  return { rows, season: s.season, round: s.round, final, rounds };
}

type Ctx = RenderContext<typeof options.default, unknown>;

function render(g: Graphics, ctx: Ctx): void {
  const { box, kit, theme } = ctx;
  const tb = tableOf(dataOf(ctx.sources), ctx.options.table, ctx.options.follow, ctx.now);
  const foot = drawCredit(g, ctx, CREDIT);
  const room = box.h - foot;
  const ink = theme.colors.ink;
  if (!tb) {
    const size = Math.round(Math.max(10, Math.min(24, room * 0.15)));
    kit.drawTracked(g, kit.truncate(g, ctx.t(W.noStandings), box.w, { size, family: theme.fonts.sans }), box.x, box.y + size * 1.2, { size, family: theme.fonts.sans, color: theme.colors.inkDim });
    return;
  }
  // The heading: which table, after which round (or final).
  // The ceilings of the text are those of a tile of a panel; a bigger one raises them.
  const k = Math.min(3, Math.max(1, Math.min(box.w / 480, box.h / 260)));
  const hs = Math.round(Math.max(9, Math.min(18 * k, room * 0.07)));
  const what = ctx.t(ctx.options.table === 'drivers' ? W.drivers : W.teams);
  const when = tb.final ? fill(ctx.t(W.final), { season: tb.season }) : fill(ctx.t(W.afterRound), { n: tb.round, of: tb.rounds });
  const headFont = { size: hs, family: theme.fonts.sans, color: theme.colors.inkDim, smallCaps: true, tracking: 0.6 };
  const head = kit.measureTracked(g, `${what} · ${when}`, headFont) <= box.w ? `${what} · ${when}` : what;
  kit.drawTracked(g, kit.truncate(g, head, box.w, headFont), box.x, box.y + hs, headFont);
  const top = box.y + hs * 1.7;
  const avail = room - hs * 1.7;

  // Rows: as many as fit at a legible size, or as many as asked, sharing the height; "+N more" under them when some are left out.
  // Asked for: as many as fit at 13 px a row at least. Otherwise: as many as fit at a size legible from afar.
  const minRow = ctx.options.rows > 0 ? 13 : Math.max(14, Math.min(40, avail / 12));
  const want = ctx.options.rows > 0 ? Math.min(ctx.options.rows, tb.rows.length) : tb.rows.length;
  const each = Math.min(avail / Math.min(want, Math.max(1, Math.floor(avail / minRow))), 46 * k);
  const plan = listLayout({ x: box.x, y: top, w: box.w, h: avail }, tb.rows.length, ctx.options, { sizes: { 'one-line': { min: each, max: each } } });
  const n = plan.shown;
  const rowH = plan.rowH;
  if (!n) return;
  let shown = tb.rows.slice(0, n);
  const followed = tb.rows.find((r) => r.followed);
  // The followed one further down takes the last line.
  if (followed && !shown.includes(followed) && n >= 2) shown = [...shown.slice(0, n - 1), followed];
  const size = Math.round(Math.max(9, Math.min(30 * k, rowH * 0.68)));
  const font = { size, family: theme.fonts.sans, color: ink };
  const bold = { size, family: theme.fonts.sansBold, color: ink };
  const leader = tb.rows[0]!.points;
  const posW = kit.measureTracked(g, '00', bold) + size * 0.5;
  const ptsW = kit.measureTracked(g, '0000', bold);
  const gapW = kit.measureTracked(g, '−000', font);
  const room2 = box.w - posW - ptsW - size * 0.6;
  const showGap = room2 - gapW - size * 0.6 > size * 9;
  const nameRoom = room2 - (showGap ? gapW + size * 0.6 : 0);
  const showTeam = ctx.options.table === 'drivers' && nameRoom > size * 15;
  const useShort = ctx.options.table === 'drivers' && nameRoom < size * 4.5;
  shown.forEach((r, i) => {
    const y = top + i * rowH + (rowH + size * 0.7) / 2;
    const color = r.followed ? theme.colors.accent : ink;
    if (r.followed) {
      g.save();
      g.globalAlpha = 0.14;
      g.fillStyle = theme.colors.accent;
      g.fillRect(box.x, top + i * rowH + 1, box.w, rowH - 2);
      g.restore();
    }
    kit.drawTracked(g, String(r.pos), box.x + posW - size * 0.5, y, { ...bold, color: r.followed ? color : theme.colors.inkDim, align: 'right' });
    const nameX = box.x + posW;
    if (showTeam) {
      const teamW = nameRoom * 0.42;
      kit.drawTracked(g, kit.truncate(g, r.name, nameRoom - teamW - size * 0.5, bold), nameX, y, { ...bold, color });
      const tf = { ...font, size: Math.round(size * 0.8), color: theme.colors.inkDim };
      kit.drawTracked(g, kit.truncate(g, r.team ?? '', teamW, tf), nameX + nameRoom - teamW, y, tf);
    } else {
      kit.drawTracked(g, kit.truncate(g, useShort ? r.short : r.name, nameRoom - size * 0.3, bold), nameX, y, { ...bold, color });
    }
    kit.drawTracked(g, String(r.points), box.x + box.w - (showGap ? gapW + size * 0.6 : 0), y, { ...bold, color, align: 'right' });
    if (showGap) kit.drawTracked(g, r.points === leader ? '' : `−${leader - r.points}`, box.x + box.w, y, { ...font, color: theme.colors.inkFaint, align: 'right' });
  });
  drawMore(g, ctx, plan, { indent: posW });
}

export const f1Standings = defineWidget({
  id: 'f1-standings',
  name: L('F1: standings', 'F1: clasificación', 'F1: Wertung', 'F1：积分榜', 'F1：積分榜'),
  description: L(
    'The Formula 1 drivers’ or constructors’ standings: position, name, points and, where there is room, the team and the gap to the leader. The driver or team you follow picked out. Names as Jolpica writes them.',
    'La clasificación de pilotos o de constructores de Fórmula 1: posición, nombre, puntos y, donde quepa, el equipo y la distancia al líder. El piloto o equipo al que sigues, resaltado. Los nombres, como los escribe Jolpica.',
    'Die Fahrer- oder Konstrukteurswertung der Formel 1: Platz, Name, Punkte und, wo Platz ist, Team und Abstand zur Spitze. Der Fahrer oder das Team, dem du folgst, hervorgehoben. Namen wie bei Jolpica.',
    '一级方程式车手或车队积分榜：名次、名称、积分，空间足够时还显示车队和与领先者的分差。突出显示你关注的车手或车队。名称沿用 Jolpica 的写法。',
    '一級方程式車手或車隊積分榜：名次、名稱、積分，空間足夠時還顯示車隊和與領先者的分差。突出顯示你關注的車手或車隊。名稱沿用 Jolpica 的寫法。',
  ),
  icon: 'trophy',
  category: 'info',
  tags: ['f1', 'formula 1', 'motorsport', 'standings', 'sports'],
  size: { min: { w: 160, h: 110 }, preferred: { w: 360, h: 300 } },
  options,
  sources: [F1],
  redraw: 'never',
  empty: ({ sources, options, now }) => !tableOf(dataOf(sources), options.table, options.follow, now),
  render,
  demo: ({ now }) => ({ sources: { [F1]: demoF1(now) }, options: { follow: 'HAM' } }),
});
