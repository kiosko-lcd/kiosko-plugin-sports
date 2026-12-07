/** What the widgets of the plugin paint alike: the credit at the foot, a small heading, a line cut to fit. */
import type { Graphics, RenderContext } from '@kiosko/sdk';

type Ctx = RenderContext<any, any>;

/** The credit, small at the foot, right-aligned: the longest of `lines` that fits. Returns the height it takes. */
export function drawCredit(g: Graphics, ctx: Ctx, lines: string[]): number {
  const { box, kit, theme } = ctx;
  const size = Math.round(Math.max(9, Math.min(15, box.h * 0.06, box.w * 0.035)));
  const font = { size, family: theme.fonts.sans, color: theme.colors.inkFaint };
  const line = lines.find((s) => kit.measureTracked(g, s, font) <= box.w) ?? kit.truncate(g, lines[lines.length - 1] ?? '', box.w, font);
  kit.drawTracked(g, line, box.x + box.w, box.y + box.h - Math.round(size * 0.3), { ...font, align: 'right' });
  return Math.round(size * 1.5);
}

/** `{name}` in a text replaced by `vars.name`. */
export const fill = (text: string, vars: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** Date formats by locale and kind, made once: building one at every paint costs memory the collector is slow to give back. */
const formats = new Map<string, Intl.DateTimeFormat>();
function format(locale: string, kind: 'weekday' | 'date'): Intl.DateTimeFormat {
  const key = `${locale} ${kind}`;
  let f = formats.get(key);
  if (!f) {
    const o: Intl.DateTimeFormatOptions = kind === 'weekday' ? { weekday: 'short' } : { day: 'numeric', month: 'short' };
    try {
      f = new Intl.DateTimeFormat(locale, o);
    } catch {
      f = new Intl.DateTimeFormat('en', o);
    }
    formats.set(key, f);
  }
  return f;
}

/** A weekday and a clock time in the screen's language: "Sat 15:00", "sáb 15:00", "周六 15:00". */
export const dayTime = (ctx: Ctx, at: number): string => `${format(ctx.locale, 'weekday').format(at)} ${ctx.fmt.time(at)}`;

/** A date in the screen's language, without the year: "8 Mar", "8 mar", "3月8日". */
export const shortDate = (ctx: Ctx, at: number): string => format(ctx.locale, 'date').format(at);
