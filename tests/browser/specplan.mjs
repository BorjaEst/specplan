import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '../../skills/specplan/node_modules/playwright/index.mjs';

const build = fileURLToPath(new URL('../../skills/specplan/scripts/build.mjs', import.meta.url));

async function openMap(t, profile, output) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'specplan-browser-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const browser = await chromium.launch({ executablePath: process.env.SPECPLAN_CHROMIUM_PATH });
  t.after(() => browser.close());
  fs.cpSync(new URL(`../fixtures/specplan-${profile}/specplan/`, import.meta.url), path.join(root, 'specplan'), { recursive: true });
  execFileSync(process.execPath, [build, root]);
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  const network = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => { if (/^https?:/.test(request.url())) network.push(request.url()); });
  await page.goto(pathToFileURL(path.join(root, output, 'index.html')).href);
  await page.locator('#panel h2').waitFor();
  return { page, errors, network };
}

test('default graph renders offline with filters for all sixteen predicates', async (t) => {
  const { page, errors, network } = await openMap(t, 'default', 'specplan/generated');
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

test('custom graph paints directed cycles and self-edges, filters and reveals every claim', async (t) => {
  const { page, errors, network } = await openMap(t, 'custom', 'maps/shore');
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
