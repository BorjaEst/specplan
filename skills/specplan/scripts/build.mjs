import fs from 'node:fs';
import path from 'node:path';
import { renderViewer } from '../../floorplan/assets/render-viewer.mjs';
import { withPolicy } from '../../floorplan/assets/page-safety.mjs';
import { loadConfiguration, loadSpecification } from './graph.mjs';
import { createSpecplanQuery } from './graph-query.mjs';

const inside = (root, candidate) => {
  const relative = path.relative(root, candidate);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
};

function resolveOutputDirectory(root, setting) {
  const requested = path.resolve(root, setting);
  const error = () => new Error('persistence.outputDirectory must be relative to and contained in the project root');
  if (path.isAbsolute(setting) || !inside(root, requested)) throw error();

  // Check the existing prefix before creating any directories. Resolve symlinks before deciding containment.
  let existing = requested;
  while (!fs.existsSync(existing)) existing = path.dirname(existing);
  const output = path.join(fs.realpathSync(existing), path.relative(existing, requested));
  if (!inside(root, output)) throw error();
  return output;
}

function checkOutputFiles(root, output) {
  const inputs = ['specification.json', 'config.json']
    .map((name) => path.join(root, 'specplan', name))
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.realpathSync(file));
  for (const name of ['graph.json', 'index.html']) {
    const file = path.join(output, name);
    if (inputs.some((input) => path.relative(input, file) === '')) {
      throw new Error(`Output would overwrite an authoring input: ${file}`);
    }
    const status = fs.lstatSync(file, { throwIfNoEntry: false });
    if (status && !status.isFile()) throw new Error(`Output is not a regular file: ${file}`);
  }
}

function build(root, check) {
  root = fs.realpathSync(root);
  const { vocabulary, persistence } = loadConfiguration(root);
  const graph = loadSpecification(root, vocabulary);
  const output = resolveOutputDirectory(root, persistence.outputDirectory);
  checkOutputFiles(root, output);
  if (check) return console.log(`Valid Specplan graph: ${graph.nodes.length} nodes, ${graph.assertions.length} assertions`);

  const queryCode = createSpecplanQuery.toString();
  const html = withPolicy(renderViewer(graph, { queryCode }), 'export');
  fs.mkdirSync(output, { recursive: true });
  const staging = fs.mkdtempSync(path.join(output, '.build-'));
  try {
    fs.writeFileSync(path.join(staging, 'graph.json'), JSON.stringify(graph, null, 2) + '\n');
    fs.writeFileSync(path.join(staging, 'index.html'), html);
    for (const name of ['graph.json', 'index.html']) fs.renameSync(path.join(staging, name), path.join(output, name));
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  console.log(`Built ${graph.nodes.length} nodes and ${graph.assertions.length} assertions in ${output}`);
}

const usage = 'Usage: node skills/specplan/scripts/build.mjs [project-root] [--check]';
const args = process.argv.slice(2);
const roots = args.filter((arg) => !arg.startsWith('-'));
try {
  if (args.includes('--help')) console.log(usage);
  else if (roots.length > 1 || args.some((arg) => arg.startsWith('-') && arg !== '--check')) throw new Error(usage);
  else build(roots[0] ?? '.', args.includes('--check'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
