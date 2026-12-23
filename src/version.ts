/** The plugin's version, as package.json says (plugin.test.ts checks they agree), and how it names itself to the services it asks. */
export const VERSION = '0.1.1';
/** createHttp adds Kiosko and its site (https://kioskolcd.dev) after this: Jolpica turns away requests that look like a browser's and asks clients to say who they are. Never anything about the person. */
export const AGENT = `kiosko-plugin-sports/${VERSION}`;
