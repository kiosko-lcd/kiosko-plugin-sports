/**
 * Records the answers the tests read (src/fixtures): Jolpica's current
 * calendar and both standings, and the next season's calendar. Four
 * requests, a second apart (Jolpica allows four a second and 500 an hour).
 *
 *   node --conditions=source scripts/capture.ts
 */
import { writeFileSync } from 'node:fs';
import { driversUrl, scheduleUrl, teamsUrl } from '../src/f1/jolpica.ts';
import { AGENT } from '../src/version.ts';

const UA = `${AGENT} Kiosko (+https://kioskolcd.dev)`;
const take: [string, string][] = [
  [scheduleUrl('current'), 'schedule-current.json'],
  [scheduleUrl(2027), 'schedule-2027.json'],
  [driversUrl('current'), 'drivers-current.json'],
  [teamsUrl('current'), 'constructors-current.json'],
];
for (const [url, file] of take) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  writeFileSync(new URL(`../src/fixtures/${file}`, import.meta.url), await res.text());
  console.log(`src/fixtures/${file}`);
  await new Promise((r) => setTimeout(r, 1000));
}
