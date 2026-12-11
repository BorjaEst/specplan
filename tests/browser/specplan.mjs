import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '../../skills/specplan/node_modules/playwright/index.mjs';

const packager = fileURLToPath(new URL('../../tools/package-specplan.mjs', import.meta.url));
const version = JSON.parse(fs.readFileSync(new URL('../../skills/specplan/package.json', import.meta.url), 'utf8')).version;
let installation;
let skill;

function chmodTree(dir, writable) {
  if (writable) fs.chmodSync(dir, 0o755);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) chmodTree(file, writable);
    else if (entry.isFile()) fs.chmodSync(file, writable ? 0o644 : 0o444);
  }
  if (!writable) fs.chmodSync(dir, 0o555);
}

before(() => {
  installation = fs.mkdtempSync(path.join(os.tmpdir(), 'specplan-installed-'));
  const stage = path.join(installation, 'stage');
  const extracted = path.join(installation, 'extracted');
  fs.mkdirSync(extracted);
  execFileSync(process.execPath, [packager, stage, '--archive']);
  const bundle = `specplan-${version}`;
  const secondStage = path.join(installation, 'second-stage');
  execFileSync(process.execPath, [packager, secondStage, '--archive']);
  assert.ok(fs.readFileSync(path.join(stage, bundle + '.tar.gz'))
    .equals(fs.readFileSync(path.join(secondStage, bundle + '.tar.gz'))), 'same source and toolchain must yield identical archives');
  execFileSync('sha256sum', ['-c', bundle + '.tar.gz.sha256'], { cwd: stage });
  execFileSync('tar', ['-xzf', path.join(stage, bundle + '.tar.gz'), '-C', extracted]);
  const plugin = path.join(extracted, bundle);
  execFileSync('sha256sum', ['-c', 'SHA256SUMS'], { cwd: plugin });
  skill = path.join(installation, '.agents', 'skills', 'specplan');
  fs.mkdirSync(path.dirname(skill), { recursive: true });
  fs.cpSync(path.join(plugin, 'skills', 'specplan'), skill, { recursive: true });
  assert.deepEqual(fs.readdirSync(path.dirname(skill)), ['specplan']);
  execFileSync('npm', ['ci', '--omit=dev', '--ignore-scripts'], { cwd: skill });
  assert.equal(fs.existsSync(path.join(skill, 'node_modules', 'playwright')), false);
  chmodTree(skill, false);
  if (process.getuid?.() !== 0) assert.throws(() => fs.accessSync(skill, fs.constants.W_OK), { code: 'EACCES' });
});

after(() => {
  if (!installation) return;
  if (skill && fs.existsSync(skill)) chmodTree(skill, true);
  fs.rmSync(installation, { recursive: true, force: true });
});

async function openMap(t, profile, output) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'specplan-browser-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const browser = await chromium.launch({ executablePath: process.env.SPECPLAN_CHROMIUM_PATH });
  t.after(() => browser.close());
  fs.cpSync(new URL(`../fixtures/specplan-${profile}/specplan/`, import.meta.url), path.join(root, 'specplan'), { recursive: true });
  const build = path.join(skill, 'scripts', 'build.mjs');
  execFileSync(process.execPath, [build, root, '--check'], { cwd: root });
  assert.equal(fs.existsSync(path.join(root, output)), false);
  execFileSync(process.execPath, [build, root], { cwd: root });
  const graphFile = path.join(root, output, 'graph.json');
  const query = (...args) => JSON.parse(execFileSync(process.execPath,
    [path.join(skill, 'scripts', 'query.mjs'), graphFile, ...args], { cwd: root, encoding: 'utf8' }));
  assert.equal(query('freshness', root).status, 'fresh');
  const html = fs.readFileSync(path.join(root, output, 'index.html'), 'utf8');
  assert.match(html, /connect-src &#39;none&#39;|connect-src 'none'/);
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  const network = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => { if (/^https?:/.test(request.url())) network.push(request.url()); });
  await page.goto(pathToFileURL(path.join(root, output, 'index.html')).href);
  await page.locator('#panel h2').waitFor();
  assert.equal(await page.getByAltText('Specplan').isVisible(), true);
  return { page, errors, network, root, query };
}

test('default graph from a read-only standalone install renders offline with sixteen predicates', async (t) => {
  const { page, errors, network, query } = await openMap(t, 'default', 'specplan/generated');
  assert.equal(query('node', 'reuse').label, 'Reuse process water');
  assert.match(await page.locator('#panel').innerText(), /Water reuse specification[\s\S]*2[\s\S]*nodes[\s\S]*2[\s\S]*assertions/);
  assert.equal(await page.locator('#ask').isVisible(), false);
  await page.getByRole('button', { name: 'Predicates' }).click();
  assert.equal(await page.locator('#legend label[data-predicate]').count(), 16);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Search nodes' }).click();
  await page.getByPlaceholder('Search by name, ID, kind or description…').fill('function');
  assert.match(await page.locator('#results').innerText(), /Reuse process water/);
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
});

test('standalone custom vocabulary preserves graph behavior and resolves bounded evidence', async (t) => {
  const { page, errors, network, root, query } = await openMap(t, 'custom', 'maps/shore');
  fs.writeFileSync(path.join(root, 'shore.md'), '# Shore\n## Winter measurements\nCross-check both stations.\n## Storm procedures\nRecord the warning.\n');
  const selection = query('context', 'north', '--predicate', 'crossChecks', '--depth', '1',
    '--max-nodes', '2', '--max-assertions', '2', '--sources', root);
  assert.deepEqual(selection.nodes.map((node) => node.id), ['north', 'south']);
  assert.deepEqual(selection.assertions.map((assertion) => assertion.id), ['winter-check', 'storm-check']);
  assert.deepEqual(selection.sources.sections.map((section) => section.heading), ['Winter measurements', 'Storm procedures']);
  assert.deepEqual(selection.sources.unresolved, []);
  const edges = page.locator('.edges g[data-predicate="crossChecks"]');
  assert.equal(await edges.count(), 3); // Parallel claims group, but the reverse and self-edges are separate.
  assert.equal(await edges.first().evaluate((element) => getComputedStyle(element).color), 'rgb(208, 134, 48)');
  await edges.first().locator('.hit').dispatchEvent('click');
  const inspector = page.locator('#panel');
  assert.match(await inspector.innerText(), /winter-check[\s\S]*Winter measurements[\s\S]*tolerance: {"cm":3}[\s\S]*metadata: {"__proto__":"source field"}[\s\S]*storm-check[\s\S]*Storm procedures[\s\S]*Storm warning/);
  assert.equal(await inspector.locator('details[open]').count(), 2);

  await page.getByRole('button', { name: 'Predicates' }).click();
  assert.deepEqual(await page.locator('#legend label').evaluateAll((labels) => labels.map((label) => label.dataset.predicate)),
    ['crossChecks', 'followsProtocol', 'supersedes']); // Also shows the unused predicate.
  const crossChecks = page.locator('#legend label[data-predicate="crossChecks"]');
  await crossChecks.click();
  await edges.first().waitFor({ state: 'detached' });
  assert.equal(await edges.count(), 0);
  await crossChecks.click();
  await edges.first().waitFor({ state: 'attached' });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Search nodes' }).click();
  await page.getByPlaceholder('Search by name, ID, kind or description…').fill('North station');
  await page.keyboard.press('Enter');
  await inspector.getByText('Monitoring station', { exact: true }).waitFor();
  assert.match(await inspector.innerText(), /Inside[\s\S]*Tide protocol[\s\S]*Incoming assertions[\s\S]*Outgoing assertions/);
  await inspector.getByRole('button', { name: 'Open', exact: true }).click();
  await page.locator('.edges g[data-predicate="followsProtocol"]').waitFor({ state: 'attached' });
  const result = await page.evaluate(() => ({
    parent: window.Specplan.query.navigation('tide').parent,
    self: window.Specplan.query.relationships('south').outgoing.find((a) => a.source === a.target).id,
    context: window.Specplan.query.selectContext(['north'], { predicates: ['followsProtocol'] }).assertions.map((a) => a.id),
  }));
  assert.deepEqual(result, { parent: 'north', self: 'reference-check', context: ['protocol-check'] });
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
});
