import fs from 'node:fs';
import path from 'node:path';
import { renderViewer, withPolicy } from './viewer-runtime.mjs';
import { fingerprints, loadConfiguration, loadSpecification } from './graph.mjs';
import { createSpecplanQuery } from './graph-query.mjs';
import { checkOutputFiles, outputIgnoreRules, outputNames, resolveOutputDirectory } from './project-paths.mjs';

function build(root, mode) {
  root = fs.realpathSync(root);
  const { vocabulary, persistence } = loadConfiguration(root);
  const output = resolveOutputDirectory(root, persistence.outputDirectory);
  checkOutputFiles(root, output);
  if (mode === '--ignore-rules') {
    if (persistence.git === 'ignore-output') console.log(outputIgnoreRules(root, output).join('\n'));
    return;
  }
  const graph = loadSpecification(root, vocabulary);
  if (mode === '--check') return console.log(`Valid Specplan graph: ${graph.nodes.length} nodes, ${graph.assertions.length} assertions`);

  graph.fingerprints = fingerprints(graph);
  const queryCode = createSpecplanQuery.toString();
  const logo = new URL('../assets/logo.png', import.meta.url);
  const html = withPolicy(renderViewer(graph, { queryCode, brand: { name: 'Specplan', logo, favicon: logo } }), 'export');
  fs.mkdirSync(output, { recursive: true });
  const staging = fs.mkdtempSync(path.join(output, '.build-'));
  try {
    fs.writeFileSync(path.join(staging, 'graph.json'), JSON.stringify(graph, null, 2) + '\n');
    fs.writeFileSync(path.join(staging, 'index.html'), html);
    for (const name of outputNames) fs.renameSync(path.join(staging, name), path.join(output, name));
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  console.log(`Built ${graph.nodes.length} nodes and ${graph.assertions.length} assertions in ${output}`);
}

const usage = 'Usage: node skills/specplan/scripts/build.mjs [project-root] [--check | --ignore-rules]';
const args = process.argv.slice(2);
const roots = args.filter((arg) => !arg.startsWith('-'));
const modes = args.filter((arg) => arg.startsWith('-'));
try {
  if (args.includes('--help')) console.log(usage);
  else if (roots.length > 1 || modes.length > 1 || modes.some((arg) => !['--check', '--ignore-rules'].includes(arg))) throw new Error(usage);
  else build(roots[0] ?? '.', modes[0]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
