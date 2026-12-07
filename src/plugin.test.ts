import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import plugin from './index.ts';
import { VERSION } from './version.ts';

const json = (file: string) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));

test('one version everywhere: package.json, the manifest, the plugin and its User-Agent', () => {
  const pkg = json('package.json');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(plugin.version, pkg.version);
  assert.equal(json('kiosko-manifest.json').version, pkg.version);
  assert.equal(VERSION, pkg.version);
  assert.equal(pkg.kiosko.id, plugin.id);
  assert.equal(pkg.kiosko.sdk, plugin.sdk);
  assert.deepEqual(pkg.kiosko.languages, plugin.languages);
});

test('it contacts Jolpica only, and has no option that sends anything anywhere', () => {
  assert.deepEqual(plugin.permissions, { network: ['api.jolpi.ca'] });
  assert.deepEqual(plugin.languages, ['en', 'es', 'de', 'zh-Hant', 'zh-Hans']);
});

test('every widget has a demo, and the demos name no place on the network', () => {
  for (const w of plugin.widgets ?? []) {
    assert.ok(w.demo, w.id);
    const d = JSON.stringify(w.demo!({ options: {} as never, now: Date.now(), locale: 'en' }));
    assert.doesNotMatch(d, /https?:|\.(com|org|net|dev|ca)\b/, w.id);
  }
});
