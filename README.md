# kiosko-plugin-sports

Sports on the panel. First, **Formula 1**: the next Grand Prix with a countdown to each session at your local time, "Live now" while one is on, and the drivers' and constructors' standings, from [Jolpica](https://github.com/jolpica/jolpica-f1). No key, no account.

A plugin for [Kiosko](https://github.com/kiosko-lcd/kiosko), the widget mosaic for small USB LCD panels.

![The next Grand Prix on a 1920×462 bar](docs/f1-next-bar.png)

## Install

In Kiosko, **Plugins → Install from npm** → `kiosko-plugin-sports`, then restart Kiosko. Or from a terminal:

```sh
npm install --prefix ~/.config/kiosko/plugins kiosko-plugin-sports
```

(macOS: `~/Library/Application Support/Kiosko/plugins`, Windows: `%APPDATA%\Kiosko\plugins`.)

## Requirements

Nothing to sign up for: internet access to `api.jolpi.ca`.

**Non-commercial use only.** Jolpica's data is under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): it may be shown for non-commercial purposes only (a panel at home, say), with the credit the widgets paint. Showing it for a business's benefit (a bar's or a shop's screen, a paid service) is outside what the licence allows.

## What it does on your machine

- **Internet**: `api.jolpi.ca` only, and only while an F1 widget is on a screen. Nothing about you is sent: the requests name the plugin and Kiosko, nothing else. When Jolpica fails, the part that failed waits at least 15 minutes (or longer, if Jolpica says so) before it is asked again, even with nothing to show yet.
- **Only what can have changed**: one shared source (`sports/f1`) for every F1 widget. It looks every 15 minutes whether anything is due, and most times asks nothing: the calendar twice a day; the standings twice a day, an hour after each race or sprint, and every half hour after a race until Jolpica has it in; the next season's calendar once a day when the season is over. Jolpica is run by volunteers and allows 500 requests an hour to everyone behind the same address: this asks a handful a day. After a 429 or a 503 it waits as long as Jolpica says.
- **Files**: only in its cache folder (RAM on Linux): `f1.json`, the season and when each part was asked, so a restart asks nothing that isn't due.

## Widgets

Every widget credits Jolpica at its foot (`Jolpica F1 · CC BY-NC-SA 4.0`). Grand Prix, circuit, driver and team names are as Jolpica writes them, in English; everything else is in your language.

### F1: next Grand Prix — `sports/f1-next`

The round, the Grand Prix, the circuit and its place, and a big **countdown** to the next session (or to the race), with its day and time at the screen's local time. Where there is room, the weekend's **sessions** (practice, sprint qualifying, sprint, qualifying, race): past ones faint, the next one picked out; in a column beside it on a bar. While a session is on, **"Live now"** and its name; during the race the tile stays on it (urgent). Between seasons, the **champion** and, once the next calendar is out, the countdown to its first race; meanwhile the widget is idle and doesn't repaint. From 1 January Jolpica's "current" season is the new year, with no races until its calendar is in: the season just over stays on the tile (its champion, its final standings) until then. A session Jolpica gives only a day for (no time yet) counts down in whole days ("92 d").

| Option | |
|---|---|
| Count down to | The next session (default) or the race. |
| Show the weekend's sessions | On. |

![A race weekend on a card](docs/f1-next.png)

![On a Kindle page, in the e-ink theme](docs/f1-next-kindle.png) ![Small, in Chinese](docs/f1-next-small.png)

### F1: standings — `sports/f1-standings`

The drivers' or the constructors' standings: position, name, points and, where there is room, the team and the gap to the leader. The heading says after which round, or that they are final. As many rows as fit, or as many as you ask; those left out are counted in a "+N more" line. The driver or team you follow is picked out, and takes the last line when they are further down (a driver followed in the constructors' table picks out their team). Before a season's first race, last season's final standings.

| Option | |
|---|---|
| Standings | Drivers (default) or constructors. |
| Rows | 0 (default): as many as fit at a size legible from afar. Those left out are counted ("+N more"). |
| Driver or team you follow | A driver's three letters (`HAM`) or a team's name; the editor offers them. |

![The drivers' standings, Hamilton followed](docs/f1-standings.png) ![The constructors', Ferrari followed](docs/f1-standings-teams.png)

The pictures above are the samples the gallery and the store show too: a made-up race weekend, and the real 2026 final standings.

## More sports

Formula 1 comes first. The plugin is laid out for more: each series has its own source and widgets (`src/f1/`), and they share the drawing (`src/draw.ts`); football leagues (fixtures, results and tables) are the next ones planned, as `sports/football-*` widgets with a source of their own.

## Tested against

- **Jolpica**, on 7 December 2026: the 2026 calendar (23 rounds, sprint weekends included), the drivers' and constructors' standings after its last round and the still-empty 2027 calendar, recorded in `src/fixtures` (`scripts/capture.ts`) and read by the tests: the parsers, what is asked when (nothing between due times, the standings after a race and until Jolpica fills it in, the next season once a day, a new season), a 429 and a 503, the countdown, "Live now", the season over, the standings with a driver followed, at every size.
- **A Kiosko 0.2.29 sandbox**, live, isolated in its own process, with Jolpica's answers of 7 December 2026: the season over (the champion, the 2027 calendar not out), and both tables.

## Development

```sh
npm test                                          # the tests, on the recorded answers
npm run check                                     # types
node --conditions=source scripts/screenshots.ts   # docs/*.png from the samples
node --conditions=source scripts/capture.ts       # record the answers again (four requests)
```

## License

MIT. The data is Jolpica's, under CC BY-NC-SA 4.0, for non-commercial use only (see Requirements); the recorded answers in `src/fixtures` are too (see NOTICE).
