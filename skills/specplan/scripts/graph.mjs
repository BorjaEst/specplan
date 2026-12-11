import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { readJsonFile } from '../../floorplan/scripts/lib/common.mjs';

const schema = readJsonFile(new URL('../references/contract.schema.json', import.meta.url));
const ajv = new Ajv2020({ allErrors: true, ownProperties: true });
ajv.addSchema(schema, 'contract');

function readInput(file) {
  try {
    return readJsonFile(file);
  } catch (error) {
    throw new Error(`${file}: ${error.code ? error.message : 'invalid JSON'}`);
  }
}

function validateShape(input, definition, file) {
  const validate = ajv.getSchema(`contract#/$defs/${definition}`);
  if (validate(input)) return;
  const issues = validate.errors.map(({ instancePath, message, params }) => {
    const property = params.missingProperty ?? params.additionalProperty ?? params.propertyName;
    return `${instancePath || '/'} ${message}${property ? ` (${JSON.stringify(property)})` : ''}`;
  });
  throw new Error(`${file}: structural validation failed\n${issues.join('\n')}`);
}

export function loadConfiguration(root) {
  const projectFile = path.join(root, 'specplan', 'config.json');
  let file = projectFile;
  try {
    fs.lstatSync(projectFile);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    file = new URL('../references/default-config.json', import.meta.url);
  }
  const config = readInput(file);
  validateShape(config, 'config', file);
  const { nodeKinds, predicates, persistence } = config;
  return {
    vocabulary: { nodeKinds, predicates },
    persistence: { outputDirectory: 'specplan/generated', git: 'manual', ...persistence },
  };
}

function checkReferences(graph, vocabulary, file) {
  const issues = [];
  const nodes = new Map();
  const assertions = new Set();

  for (const [index, node] of graph.nodes.entries()) {
    const at = `/nodes/${index}`;
    if (nodes.has(node.id)) issues.push(`${at}/id duplicate node ID "${node.id}"`);
    else nodes.set(node.id, { node, at });
    if (!Object.hasOwn(vocabulary.nodeKinds, node.kind)) issues.push(`${at}/kind unknown node kind "${node.kind}"`);
  }
  for (const { node, at } of nodes.values()) {
    if (node.parent && !nodes.has(node.parent)) issues.push(`${at}/parent unknown parent "${node.parent}"`);
  }

  // Each parent chain is checked once, without recursion. Assertion cycles are unrelated.
  const visited = new Set();
  for (const id of nodes.keys()) {
    const chain = new Set();
    let next = id;
    while (nodes.has(next) && !visited.has(next)) {
      const { node, at } = nodes.get(next);
      if (chain.has(next)) {
        issues.push(`${at}/parent navigation cycle at "${next}"`);
        break;
      }
      chain.add(next);
      next = node.parent;
    }
    for (const member of chain) visited.add(member);
  }

  for (const [index, assertion] of graph.assertions.entries()) {
    const at = `/assertions/${index}`;
    if (assertions.has(assertion.id)) issues.push(`${at}/id duplicate assertion ID "${assertion.id}"`);
    assertions.add(assertion.id);
    if (!Object.hasOwn(vocabulary.predicates, assertion.predicate)) issues.push(`${at}/predicate unknown predicate "${assertion.predicate}"`);
    for (const endpoint of ['source', 'target']) {
      if (!nodes.has(assertion[endpoint])) issues.push(`${at}/${endpoint} unknown node "${assertion[endpoint]}"`);
    }
  }
  if (issues.length) throw new Error(`${file}: referential validation failed\n${issues.join('\n')}`);
}

function readSpecification(root) {
  const file = path.join(root, 'specplan', 'specification.json');
  const graph = readInput(file);
  validateShape(graph, 'graph', file);
  return { graph, file };
}

export function loadSpecification(root, vocabulary) {
  const { graph, file } = readSpecification(root);
  checkReferences(graph, vocabulary, file);
  return { ...graph, vocabulary };
}

// JSON object member order has no meaning in authoring; array order remains part of the graph.
function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(value).sort()
    .map((key) => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}

export function fingerprints({ version, project, nodes, assertions, vocabulary }) {
  const hash = (value) => createHash('sha256').update(canonicalJson(value)).digest('hex');
  return {
    version: 1,
    specification: hash({ version, project, nodes, assertions }),
    vocabulary: hash(vocabulary),
  };
}

export function graphFreshness(graph, root) {
  if (graph.fingerprints?.version !== 1) {
    return { status: 'unknown', reason: 'missing-or-unsupported-fingerprints', semantic: 'not-checked' };
  }

  let expected;
  try {
    const { vocabulary } = loadConfiguration(root);
    const { graph: authored } = readSpecification(root);
    expected = fingerprints({ ...authored, vocabulary });
  } catch (error) {
    return { status: 'unknown', reason: 'invalid-or-unavailable-inputs', detail: error.message, semantic: 'not-checked' };
  }
  const embedded = fingerprints(graph);
  const changed = ['specification', 'vocabulary'].filter((key) => graph.fingerprints[key] !== expected[key]);
  const mismatched = ['specification', 'vocabulary'].filter((key) => graph.fingerprints[key] !== embedded[key]);
  return { status: changed.length || mismatched.length ? 'stale' : 'fresh', changed, mismatched, semantic: 'not-checked' };
}
