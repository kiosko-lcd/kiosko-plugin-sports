/**
 * The pictures of the README and the store (docs/*.png), painted by Kiosko's
 * own compositor with the widgets' samples (a made-up race weekend; the real
 * 2026 final standings), at the sizes panels have: a card per widget, a
 * 1920×462 bar, a small tile and a Kindle page in the e-ink theme.
 *
 *   node --conditions=source scripts/screenshots.ts [folder]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Registry, composeWidget, normalize } from '@kiosko/core';
import { themeById } from '@kiosko/sdk';
import core from '@kiosko/plugin-core';
import plugin from '../src/index.ts';

const registry = new Registry();
registry.add(core);
registry.add(plugin);
// A Saturday afternoon in Madrid.
process.env.TZ ??= 'Europe/Madrid';
const now = Date.parse('2026-12-05T12:45:00');
const out = new URL(process.argv[2] ? `file://${process.argv[2].replace(/\/?$/, '/')}` : '../docs/', import.meta.url);
mkdirSync(out, { recursive: true });

const shots: [string, string, number, number, string, string, Record<string, unknown>?][] = [
  ['f1-next.png', 'sports/f1-next', 480, 240, 'en', 'midnight'],
  ['f1-standings.png', 'sports/f1-standings', 360, 300, 'en', 'midnight', { follow: 'HAM' }],
  ['f1-next-bar.png', 'sports/f1-next', 1920, 462, 'es', 'midnight'],
  ['f1-standings-teams.png', 'sports/f1-standings', 480, 300, 'de', 'graphite', { table: 'teams', follow: 'Ferrari' }],
  ['f1-next-small.png', 'sports/f1-next', 240, 110, 'zh-Hans', 'graphite'],
  ['f1-next-kindle.png', 'sports/f1-next', 600, 800, 'en', 'ink'],
];
for (const [file, type, width, height, locale, themeId, options] of shots) {
  const cfg = normalize({ locale, theme: themeId });
  const r = composeWidget({ cfg, registry, theme: themeById(themeId), type, width, height, now, ...(options ? { options } : {}) });
  writeFileSync(new URL(file, out), r.canvas.toBuffer('image/png'));
  console.log(new URL(file, out).pathname);
}
