import { readJsonFile } from '../../floorplan/scripts/lib/common.mjs';
import { createSpecplanQuery } from './graph-query.mjs';

const usage = `Usage: node skills/specplan/scripts/query.mjs <graph.json> <operation> [arguments]
  node <id>
  assertion <id>
  assertions [predicate]
  relationships <node-id> [predicate]
  navigation [node-id]
  traverse <node-id> [incoming|outgoing|both] [predicate]`;

const [file, operation, ...args] = process.argv.slice(2);
const arity = new Map([
  ['node', [1, 1]], ['assertion', [1, 1]], ['assertions', [0, 1]],
  ['relationships', [1, 2]], ['navigation', [0, 1]], ['traverse', [1, 3]],
]);
try {
  if (file === '--help') console.log(usage);
  else {
    const limits = arity.get(operation);
    if (!file || !limits || args.length < limits[0] || args.length > limits[1]) throw new Error(usage);
    const graph = readJsonFile(file);
    if (graph?.version !== 1 || !graph.vocabulary || !Array.isArray(graph.nodes) || !Array.isArray(graph.assertions)) {
      throw new Error(`${file}: expected a built Specplan v1 graph`);
    }
    const query = createSpecplanQuery(graph);
    const result = operation === 'traverse'
      ? query.traverse(args[0], { direction: args[1], predicate: args[2] })
      : query[operation](...args);
    console.log(JSON.stringify(result, null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
