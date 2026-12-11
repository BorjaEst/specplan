import { readJsonFile } from '../../floorplan/scripts/lib/common.mjs';
import { createSpecplanQuery } from './graph-query.mjs';
import { resolveEvidence } from './sources.mjs';

const usage = `Usage: node skills/specplan/scripts/query.mjs <graph.json> <operation> [arguments]
  node <id>
  assertion <id>
  assertions [predicate]
  relationships <node-id> [predicate]
  navigation [node-id]
  traverse <node-id> [incoming|outgoing|both] [predicate]
  context <seed-id>... [--predicate <id>]... [--kind <id>]...
          [--direction <incoming|outgoing|both>] [--depth <n>]
          [--max-nodes <n>] [--max-assertions <n>] [--sources <project-root>]
  sources <project-root> <node|assertion> <id>...
  freshness <project-root>`;

const [file, operation, ...args] = process.argv.slice(2);
const arity = new Map([
  ['node', [1, 1]], ['assertion', [1, 1]], ['assertions', [0, 1]],
  ['relationships', [1, 2]], ['navigation', [0, 1]], ['traverse', [1, 3]],
  ['context', [1, Infinity]], ['sources', [3, Infinity]], ['freshness', [1, 1]],
]);

function contextArgs(args) {
  const seeds = [];
  const filters = new Map([['--predicate', 'predicates'], ['--kind', 'nodeKinds']]);
  const bounds = new Map([['--depth', 'maxDepth'], ['--max-nodes', 'maxNodes'], ['--max-assertions', 'maxAssertions']]);
  const fields = new Map([['--direction', 'direction'], ['--sources', 'sourceRoot'], ...bounds]);
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (!key.startsWith('-')) {
      seeds.push(key);
      continue;
    }
    if (!filters.has(key) && !fields.has(key)) throw new Error(`Unknown context option "${key}"`);
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(`${key} requires a value`);
    if (filters.has(key)) (options[filters.get(key)] ??= []).push(value);
    else {
      const field = fields.get(key);
      if (Object.hasOwn(options, field)) throw new Error(`${key} may only be specified once`);
      if (bounds.has(key) && !/^\d+$/.test(value)) throw new Error(`${key} requires a nonnegative integer`);
      options[field] = bounds.has(key) ? Number(value) : value;
    }
  }
  return { seeds, ...options };
}

function runQuery(graph, operation, args) {
  const query = createSpecplanQuery(graph);
  if (operation === 'context') {
    const { seeds, sourceRoot, ...options } = contextArgs(args);
    const selection = query.selectContext(seeds, options);
    return sourceRoot ? { ...selection, sources: resolveEvidence(sourceRoot, selection) } : selection;
  }
  if (operation === 'sources') {
    const [root, type, ...ids] = args;
    if (!['node', 'assertion'].includes(type)) throw new Error('Evidence type must be node or assertion');
    const records = [...new Set(ids)].map((id) => {
      const record = query[type](id);
      if (!record) throw new Error(`Unknown ${type} "${id}"`);
      return record;
    });
    return resolveEvidence(root, { nodes: type === 'node' ? records : [], assertions: type === 'assertion' ? records : [] });
  }
  if (operation === 'traverse') return query.traverse(args[0], { direction: args[1], predicate: args[2] });
  return query[operation](...args);
}

try {
  if (file === '--help') console.log(usage);
  else {
    const limits = arity.get(operation);
    if (!file || !limits || args.length < limits[0] || args.length > limits[1]) throw new Error(usage);
    const graph = readJsonFile(file);
    if (graph?.version !== 1 || !graph.vocabulary || !Array.isArray(graph.nodes) || !Array.isArray(graph.assertions)) {
      throw new Error(`${file}: expected a built Specplan v1 graph`);
    }
    let result;
    if (operation === 'freshness') {
      const { graphFreshness } = await import('./graph.mjs');
      result = graphFreshness(graph, args[0]);
      if (result.status !== 'fresh') process.exitCode = 1;
    } else result = runQuery(graph, operation, args);
    console.log(JSON.stringify(result, null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
