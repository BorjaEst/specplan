import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scriptCode, scriptJson } from './page-safety.mjs';

const assets = fileURLToPath(new URL('.', import.meta.url));
const asset = (name) => path.join(assets, name);
function dataUri(file) { return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); }
function escapeHtml(s) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

/** Assemble the shared offline viewer; callers choose the query and extension scripts. */
export function renderViewer(graph, { queryCode, uiScripts = '', brand = {
  name: 'Floorplan', logo: asset('logo.png'), favicon: asset('favicon.png'),
} }) {
  const template = fs.readFileSync(asset('viewer.html'), 'utf8');
  // The layout engine (elkjs 0.9.3) and fonts (Inter, JetBrains Mono) are bundled in assets/vendor/ and
  // inlined, so the map makes no outside requests and works offline.
  const vendor = asset('vendor');
  const elkTag = `<script>${scriptCode(fs.readFileSync(path.join(vendor, 'elk.bundled.js'), 'utf8'))}</script>`;
  const FONT_RANGES = {
    latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  };
  const fontCss = [['Inter', 'inter'], ['JetBrains Mono', 'jetbrains-mono']].flatMap(([family, file]) => Object.entries(FONT_RANGES).map(([subset, range]) =>
    `@font-face{font-family:"${family}";font-style:normal;font-display:swap;font-weight:100 900;unicode-range:${range};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(vendor, 'fonts', `${file}-${subset}-wght-normal.woff2`)).toString('base64')}) format("woff2")}`)).join('\n');
  // Specplan permits arbitrary nested JSON qualifications. Parse the text instead of treating it
  // as a JS object literal, where "__proto__" would change the object's prototype rather than be data.
  const data = graph.version === 1 && graph.vocabulary
    ? `JSON.parse(${scriptJson(JSON.stringify(graph))})`
    : scriptJson(graph);
  // Code goes in through scriptCode and the map's data through scriptJson (assets/page-safety.mjs), and the data
  // goes in last, so nothing in it can be taken for one of the page's own placeholders.
  return template
    .replace('/*__GRAPH_QUERY__*/', () => scriptCode(queryCode))
    .replace('<!--__ELK_SCRIPT__-->', () => elkTag)
    .replace('/*__FONTS__*/', () => fontCss)
    .replace(/__FLOORPLAN_TITLE__/g, () => escapeHtml(`${graph.project.name} map`))
    .replace(/__VIEWER_BRAND__/g, () => escapeHtml(brand.name))
    .replace(/__FLOORPLAN_LOGO__/g, () => dataUri(brand.logo))
    .replace(/__FLOORPLAN_FAVICON__/g, () => dataUri(brand.favicon))
    .replace('<!--__UI_EXTENSIONS__-->', () => uiScripts)
    .replace('/*__FLOORPLAN_DATA__*/null', () => data);
}
