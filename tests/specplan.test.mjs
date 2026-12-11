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
  const { vocabulary, fingerprints, ...authored } = read(path.join(out, 'graph.json'));
  assert.deepEqual(authored, read(spec));
  assert.equal(fingerprints.version, 1);
  assert.match(fingerprints.specification, /^[\da-f]{64}$/);
  assert.match(fingerprints.vocabulary, /^[\da-f]{64}$/);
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
  const { fingerprints, ...runtime } = graph;
  assert.deepEqual(runtime, { ...input, vocabulary: { nodeKinds, predicates } });
  assert.equal(fingerprints.version, 1);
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

test('context uses explicit multi-seed breadth-first selection without inferring claims', () => {
  const graph = read(new URL('./fixtures/specplan-custom/specplan/specification.json', import.meta.url));
  const select = createSpecplanQuery(graph).selectContext;
  const ids = (records) => records.map(({ id }) => id);
  const selected = select(['south', 'north', 'south'], {
    direction: 'both', predicates: ['crossChecks'], nodeKinds: ['station'], maxDepth: 1,
  });
  assert.deepEqual(selected.seeds, ['south', 'north']);
  assert.deepEqual(ids(selected.nodes), ['south', 'north']);
  assert.deepEqual(ids(selected.assertions), ['reverse-check', 'reference-check', 'winter-check', 'storm-check']);
  assert.deepEqual(selected.assertions[2], graph.assertions[0]);
  assert.deepEqual(selected.truncated, { nodes: false, assertions: false });
  assert.deepEqual(ids(select(['north'], { direction: 'incoming', maxDepth: 1 }).assertions), ['reverse-check']);
  assert.deepEqual(ids(select(['north'], { nodeKinds: ['protocol'] }).nodes), ['north', 'tide']);
  assert.deepEqual(ids(select(['south'], { maxDepth: 2 }).nodes), ['south', 'north', 'tide']);
  assert.deepEqual(select(['north'], { maxDepth: 0 }).assertions, []);
  assert.throws(() => select(['unknown']), /Unknown seed/);
  assert.throws(() => select(['north'], { predicates: ['requires'] }), /Unknown predicate/);
  assert.throws(() => select(['north'], { nodeKinds: ['constructor'] }), /Unknown node kind/);
  assert.throws(() => select(['north', 'south'], { maxNodes: 1 }), /every seed/);
  assert.throws(() => select(['north'], { direction: 'reverse' }), /direction/);
});

test('context budgets prune expansion and do not leave dangling assertion endpoints', () => {
  const graph = read(new URL('./fixtures/specplan-custom/specplan/specification.json', import.meta.url));
  const select = createSpecplanQuery(graph).selectContext;
  const nodesBound = select(['north'], { maxNodes: 1 });
  assert.deepEqual(nodesBound.nodes.map(({ id }) => id), ['north']);
  assert.deepEqual(nodesBound.assertions, []);
  assert.deepEqual(nodesBound.truncated, { nodes: true, assertions: false });

  const edgesBound = select(['north'], { maxAssertions: 1 });
  assert.deepEqual(edgesBound.nodes.map(({ id }) => id), ['north', 'south']);
  assert.deepEqual(edgesBound.assertions, [graph.assertions[0]]);
  assert.deepEqual(edgesBound.truncated, { nodes: false, assertions: true });
  assert.deepEqual(select(['south'], { maxAssertions: 0 }).truncated, { nodes: false, assertions: true });
});

test('context CLI consolidates Markdown evidence and retains claim associations and failures', (t) => {
  const { root, spec, out, build } = setup(t, 'custom');
  const graph = read(spec);
  graph.nodes[0].evidence = [{ source: 'shore.md', locator: '#winter-measurements' }];
  graph.assertions[0].evidence.push(
    { source: 'shore.md', locator: 'Repeated' },
    { source: 'shore.md', locator: 'Made up' },
    { source: 'lost.md', locator: 'Heading' },
    { source: '../outside.md', locator: 'Heading' },
    { source: 'https://example.test/shore.md', locator: 'Heading' },
  );
  graph.assertions[1].evidence.push({ source: './shore.md', locator: '## Winter measurements' });
  write(spec, graph);
  fs.writeFileSync(path.join(root, 'shore.md'), [
    '# Shore', '## Winter measurements', 'Compare both stations.',
    '### Instrument notes', 'Use the calibrated gauge.',
    '~~~md', '## Winter measurements', '~~~', 'Storm procedures', '---',
    'Record the warning.', '## Repeated', 'One', '## Repeated', 'Two',
  ].join('\n'));
  const built = build();
  assert.equal(built.status, 0, built.stderr);
  const builtPath = path.join(out, 'graph.json');
  const query = (...args) => spawnSync(process.execPath, [queryCli, builtPath, ...args], { encoding: 'utf8' });
  const result = query('context', 'north', 'south', '--predicate', 'crossChecks', '--depth', '1',
    '--max-assertions', '2', '--kind', 'station', '--sources', root);
  assert.equal(result.status, 0, result.stderr);
  const { assertions, sources, truncated } = JSON.parse(result.stdout);
  assert.deepEqual(assertions, graph.assertions.slice(0, 2));
  assert.deepEqual(truncated, { nodes: false, assertions: true });
  assert.deepEqual(sources.sections.map(({ heading, startLine, endLine }) => [heading, startLine, endLine]),
    [['Winter measurements', 2, 8], ['Storm procedures', 9, 11]]);
  assert.deepEqual(sources.sections[0].references.map(({ type, id }) => [type, id]),
    [['node', 'north'], ['assertion', 'winter-check'], ['assertion', 'storm-check']]);
  assert.match(sources.sections[0].text, /Use the calibrated gauge/);
  assert.doesNotMatch(sources.sections[0].text, /Record the warning/);
  assert.deepEqual(sources.unresolved.map(({ status }) => status),
    ['ambiguous-locator', 'missing-locator', 'missing-source', 'outside-project', 'unsupported-source']);
  assert.deepEqual(sources.unresolved[0].candidates.map(({ line }) => line), [12, 14]);

  const direct = query('sources', root, 'assertion', 'storm-check');
  assert.equal(direct.status, 0, direct.stderr);
  assert.deepEqual(JSON.parse(direct.stdout).sections.map(({ heading }) => heading), ['Storm procedures', 'Winter measurements']);
  assert.equal(query('context', 'north', '--depth', '-1').status, 1);
});

test('source excerpts have per-section and total budgets without dropping citations', async (t) => {
  const { resolveEvidence } = await import('../skills/specplan/scripts/sources.mjs');
  const { root } = setup(t);
  const names = Array.from({ length: 7 }, (_, index) => `Section ${index}`);
  fs.writeFileSync(path.join(root, 'long.md'), names.map((name) => `# ${name}\n${'x'.repeat(5000)}`).join('\n'));
  const result = resolveEvidence(root, {
    nodes: [{ id: 'item', evidence: names.map((locator) => ({ source: 'long.md', locator })) }], assertions: [],
  });
  assert.equal(result.sections.length, 7);
  assert.ok(result.sections.every((section) => section.truncated && section.references.length === 1));
  assert.equal(result.sections[0].text.length, 4000);
  assert.equal(result.sections.at(-1).text, '');
});

test('source resolution does not read a project symlink pointing outside its root', {
  skip: process.platform === 'win32' && 'creating symlinks requires Windows Developer Mode',
}, async (t) => {
  const { resolveEvidence } = await import('../skills/specplan/scripts/sources.mjs');
  const { root } = setup(t);
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'specplan-outside-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  fs.writeFileSync(path.join(outside, 'notes.md'), '# Draft\nNot a project source.');
  fs.symlinkSync(path.join(outside, 'notes.md'), path.join(root, 'notes.md'));
  const result = resolveEvidence(root, {
    nodes: [{ id: 'item', evidence: [{ source: 'notes.md', locator: 'Draft' }] }],
    assertions: [],
  });
  assert.deepEqual(result.sections, []);
  assert.equal(result.unresolved[0].status, 'outside-project');
});

test('freshness distinguishes graph, vocabulary and legacy snapshots from source review', (t) => {
  const { root, spec, config, out, build } = setup(t, 'custom');
  const built = build();
  assert.equal(built.status, 0, built.stderr);
  const builtPath = path.join(out, 'graph.json');
  const freshness = () => {
    const run = spawnSync(process.execPath, [queryCli, builtPath, 'freshness', root], { encoding: 'utf8' });
    assert.ok(run.stdout, run.stderr);
    return { exit: run.status, ...JSON.parse(run.stdout) };
  };
  const expected = { exit: 0, status: 'fresh', changed: [], mismatched: [], semantic: 'not-checked' };
  const original = read(builtPath);
  assert.deepEqual(freshness(), expected);
  const rebuilt = build();
  assert.equal(rebuilt.status, 0, rebuilt.stderr);
  assert.deepEqual(read(builtPath).fingerprints, original.fingerprints);
  const authored = read(spec);
  fs.writeFileSync(path.join(root, 'shore.md'), 'Source text changes cannot establish semantic freshness.');
  fs.writeFileSync(spec, JSON.stringify(authored, null, 2));
  assert.deepEqual(freshness(), expected);

  write(spec, { ...authored, project: { name: 'Updated shore monitoring' } });
  assert.deepEqual(freshness(), { ...expected, exit: 1, status: 'stale', changed: ['specification'] });
  write(spec, authored);
  const vocabulary = read(config);
  vocabulary.predicates.crossChecks.label = 'Compares readings';
  write(config, vocabulary);
  assert.deepEqual(freshness(), { ...expected, exit: 1, status: 'stale', changed: ['vocabulary'] });
  vocabulary.predicates.crossChecks.label = original.vocabulary.predicates.crossChecks.label;
  write(config, vocabulary);
  const removedPredicate = structuredClone(vocabulary);
  delete removedPredicate.predicates.crossChecks;
  write(config, removedPredicate);
  assert.deepEqual(freshness(), { ...expected, exit: 1, status: 'stale', changed: ['vocabulary'] });
  write(config, vocabulary);

  const changedOutput = structuredClone(original);
  changedOutput.nodes[0].label = 'Changed outside the builder';
  write(builtPath, changedOutput);
  assert.deepEqual(freshness(), { ...expected, exit: 1, status: 'stale', mismatched: ['specification'] });
  delete changedOutput.fingerprints;
  write(builtPath, changedOutput);
  assert.deepEqual(freshness(), { exit: 1, status: 'unknown', reason: 'missing-or-unsupported-fingerprints', semantic: 'not-checked' });
});

test('ignore-output suggests exact generated paths without changing Git or authoring files', (t) => {
  const { root, config, spec, build } = setup(t, 'custom');
  const ignore = path.join(root, '.gitignore');
  fs.writeFileSync(ignore, '# project-owned\n');
  const manual = build('--ignore-rules');
  assert.equal(manual.status, 0, manual.stderr);
  assert.equal(manual.stdout, '');
  const input = read(config);
  input.persistence = { git: 'ignore-output', outputDirectory: 'specplan' };
  write(config, input);
  const original = fs.readFileSync(spec);
  const rules = build('--ignore-rules');
  assert.equal(rules.status, 0, rules.stderr);
  assert.deepEqual(rules.stdout.trim().split(/\r?\n/), ['/specplan/graph.json', '/specplan/index.html']);
  const built = build();
  assert.equal(built.status, 0, built.stderr);
  assert.equal(fs.readFileSync(ignore, 'utf8'), '# project-owned\n');
  assert.deepEqual(fs.readFileSync(spec), original);
});
