import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scriptBlocks } from '../skills/floorplan/assets/page-safety.mjs';
import { createSpecplanQuery } from '../skills/specplan/scripts/graph-query.mjs';

const cli = fileURLToPath(new URL('../skills/specplan/scripts/build.mjs', import.meta.url));
const queryCli = fileURLToPath(new URL('../skills/specplan/scripts/query.mjs', import.meta.url));
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value));

function setup(t, profile = 'default') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'specplan-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.cpSync(new URL(`./fixtures/specplan-${profile}/specplan/`, import.meta.url), path.join(root, 'specplan'), { recursive: true });
  const spec = path.join(root, 'specplan', 'specification.json');
  const config = path.join(root, 'specplan', 'config.json');
  const out = path.join(root, profile === 'default' ? 'specplan/generated' : 'maps/shore');
  const build = (...args) => spawnSync(process.execPath, [cli, root, ...args], { encoding: 'utf8' });
  return { root, spec, config, out, build };
}

test('builds the default graph without discovery and validates the full default vocabulary', (t) => {
  const { root, spec, out, build } = setup(t);
  const check = build('--check');
  assert.equal(check.status, 0, check.stderr);
  assert.equal(fs.existsSync(out), false);

  const run = build();
  assert.equal(run.status, 0, run.stderr);
  const { vocabulary, ...authored } = read(path.join(out, 'graph.json'));
  assert.deepEqual(authored, read(spec));
  assert.deepEqual(Object.keys(vocabulary.predicates), [
    'type', 'subClassOf', 'isPartOf', 'requires', 'uses', 'constrainedBy', 'hasInput', 'hasOutput',
    'allocatedTo', 'references', 'isDefinedBy', 'implementedBy', 'satisfiedBy', 'validatedBy',
    'wasDerivedFrom', 'wasInfluencedBy',
  ]);
  assert.deepEqual(fs.readdirSync(root), ['specplan']);
  assert.deepEqual(fs.readdirSync(out).sort(), ['graph.json', 'index.html']);
});

test('build replaces the defaults, preserves every assertion, and makes an offline viewer', (t) => {
  const { root, spec, config, out, build } = setup(t, 'custom');
  const input = read(spec);
  input.assertions[0].qualifications.comment = '</script> <draft>';
  write(spec, input);
  fs.writeFileSync(path.join(root, '.gitignore'), 'keep-me\n');
  const run = build();
  assert.equal(run.status, 0, run.stderr);
  const graphFile = path.join(out, 'graph.json');
  const graph = read(graphFile);
  const { nodeKinds, predicates } = read(config);
  assert.deepEqual(graph, { ...input, vocabulary: { nodeKinds, predicates } });
  assert.equal(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), 'keep-me\n');

  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(html, /connect-src &#39;none&#39;|connect-src 'none'/);
  const data = scriptBlocks(html).find(({ body }) => body.startsWith('window.FLOORPLAN = ')).body;
  const encoded = /^window\.FLOORPLAN = JSON\.parse\((.*)\);$/.exec(data)?.[1];
  assert.deepEqual(JSON.parse(JSON.parse(encoded)), graph);
  assert.doesNotMatch(html, /<\/script> <draft>|\/\* ui\//);

  const query = spawnSync(process.execPath, [queryCli, graphFile, 'assertion', 'storm-check'], { encoding: 'utf8' });
  assert.equal(query.status, 0, query.stderr);
  assert.deepEqual(JSON.parse(query.stdout), input.assertions[1]);
});

test('validates structure, reference integrity and navigation cycles separately from assertion cycles', (t) => {
  const { spec, out, build } = setup(t, 'custom');
  const initial = build();
  assert.equal(initial.status, 0, initial.stderr);
  const valid = read(spec);
  const previous = fs.readFileSync(path.join(out, 'graph.json'), 'utf8');
  const structural = structuredClone(valid);
  structural.nodes[0].id = 'bad id';
  structural.assertions[0].evidence = [];
  write(spec, structural);
  const badShape = build();
  assert.equal(badShape.status, 1);
  assert.match(badShape.stderr, /structural validation failed[\s\S]*\/nodes\/0\/id[\s\S]*\/assertions\/0\/evidence/);

  const referential = structuredClone(valid);
  referential.nodes[0].parent = 'tide';
  referential.nodes[1].parent = 'missing-parent';
  referential.nodes[1].kind = 'constructor';
  referential.nodes.push(referential.nodes[0]);
  referential.assertions[0].predicate = 'requires';
  referential.assertions[0].source = 'missing-source';
  referential.assertions[0].target = 'missing-target';
  referential.assertions[1].id = referential.assertions[0].id;
  write(spec, referential);
  const badReferences = build();
  assert.equal(badReferences.status, 1);
  assert.match(badReferences.stderr, /referential validation failed/);
  for (const issue of ['duplicate node ID', 'duplicate assertion ID', 'unknown parent', 'navigation cycle',
    'unknown node kind "constructor"', 'unknown predicate "requires"', 'missing-source', 'missing-target']) {
    assert.ok(badReferences.stderr.includes(issue), badReferences.stderr);
  }
  assert.equal(fs.readFileSync(path.join(out, 'graph.json'), 'utf8'), previous);
});

test('rejects invalid project configuration and output paths outside the project', (t) => {
  const { config, build } = setup(t, 'custom');
  const valid = read(config);
  write(config, { ...valid, version: 2 });
  const badConfig = build();
  assert.equal(badConfig.status, 1);
  assert.match(badConfig.stderr, /config\.json: structural validation failed/);
  write(config, { ...valid, persistence: { outputDirectory: '../outside' } });
  const outside = build();
  assert.equal(outside.status, 1);
  assert.match(outside.stderr, /persistence\.outputDirectory/);
});

test('semantic queries retain direction and full claims and never follow navigation parents', () => {
  const graph = read(new URL('./fixtures/specplan-custom/specplan/specification.json', import.meta.url));
  const query = createSpecplanQuery(graph);
  const ids = (records) => records.map(({ id }) => id);
  assert.deepEqual(query.node('north'), graph.nodes[0]);
  assert.deepEqual(query.assertion('winter-check'), graph.assertions[0]);
  assert.equal(query.assertion('not-an-id'), null);
  assert.deepEqual(ids(query.assertions('crossChecks')), ['winter-check', 'storm-check', 'reverse-check', 'reference-check']);
  assert.deepEqual(query.navigation(), { parent: null, children: ['north', 'south'] });
  assert.deepEqual(query.navigation('tide'), { parent: 'north', children: [] });
  assert.deepEqual(query.relationships('south', 'crossChecks'), {
    incoming: [graph.assertions[0], graph.assertions[1], graph.assertions[3]],
    outgoing: [graph.assertions[2], graph.assertions[3]],
  });
  const reached = query.traverse('south', { direction: 'both', predicate: 'crossChecks' });
  assert.deepEqual(ids(reached.nodes), ['south', 'north']);
  assert.deepEqual(new Set(ids(reached.assertions)), new Set(ids(query.assertions('crossChecks'))));
  assert.deepEqual(ids(query.traverse('tide').nodes), ['tide']);
  assert.deepEqual(ids(query.traverse('north', { maxDepth: 0 }).assertions), []);
  assert.throws(() => query.traverse('north', { direction: 'unknown' }), /direction/);
});
