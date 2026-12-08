/**
 * Sports on the panel. First, Formula 1 from Jolpica: the next Grand Prix
 * with a countdown to each session, and the drivers' and constructors'
 * standings, from one shared source that asks only when something can have
 * changed. Other sports (football leagues) come as widgets of their own,
 * each series with its own source, sharing the drawing (see src/draw.ts).
 */
import { definePlugin } from '@kiosko/sdk';
import { JOLPICA_HOST } from './f1/jolpica.ts';
import { f1Next } from './f1/next.ts';
import { f1Source } from './f1/source.ts';
import { f1Standings } from './f1/standings.ts';
import { L, LANGUAGES } from './i18n.ts';
import { VERSION } from './version.ts';

export { f1Next } from './f1/next.ts';
export { f1Source } from './f1/source.ts';
export { f1Standings } from './f1/standings.ts';

export default definePlugin({
  id: 'sports',
  name: L('Sports', 'Deportes', 'Sport', '体育', '體育'),
  version: VERSION,
  description: L(
    'Sports on the panel. Formula 1: the next Grand Prix with a countdown to each session at your local time, and the drivers’ and constructors’ standings, from Jolpica. No key, no account.',
    'Deportes en el panel. Fórmula 1: el próximo Gran Premio con cuenta atrás a cada sesión a tu hora, y las clasificaciones de pilotos y constructores, de Jolpica. Sin clave ni cuenta.',
    'Sport auf dem Panel. Formel 1: der nächste Grand Prix mit Countdown zu jeder Session in deiner Ortszeit sowie Fahrer- und Konstrukteurswertung, von Jolpica. Ohne Schlüssel, ohne Konto.',
    '面板上的体育。一级方程式：下一站大奖赛，按当地时间显示每节倒计时，以及车手和车队积分榜，数据来自 Jolpica。无需密钥或账号。',
    '面板上的體育。一級方程式：下一站大獎賽，按當地時間顯示每節倒數，以及車手和車隊積分榜，資料來自 Jolpica。無需金鑰或帳號。',
  ),
  author: 'Loksly',
  license: 'MIT',
  homepage: 'https://github.com/kiosko-lcd/kiosko-plugin-sports#readme',
  repository: 'https://github.com/kiosko-lcd/kiosko-plugin-sports',
  icon: 'trophy',
  sdk: '^0.2.12',
  platforms: ['linux', 'darwin', 'win32'],
  languages: LANGUAGES,
  // Jolpica's API. Nothing else.
  permissions: { network: [JOLPICA_HOST] },
  resources: {
    memoryMb: 20,
    cpu: 'low',
    note: L(
      'Only text: the season’s calendar and standings, kept in a small file of its cache folder.',
      'Solo texto: el calendario y las clasificaciones de la temporada, en un fichero pequeño de su carpeta de caché.',
      'Nur Text: Kalender und Wertungen der Saison, in einer kleinen Datei seines Cache-Ordners.',
      '只有文字：赛季赛历和积分榜，保存在缓存文件夹中的一个小文件里。',
      '只有文字：賽季賽曆和積分榜，保存在快取資料夾中的一個小檔案裡。',
    ),
  },
  sources: [f1Source],
  widgets: [f1Next, f1Standings],
});
