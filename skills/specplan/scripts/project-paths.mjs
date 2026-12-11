import fs from 'node:fs';
import path from 'node:path';

export function withinProject(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

export const outputNames = ['graph.json', 'index.html'];

export function resolveOutputDirectory(root, setting) {
  const requested = path.resolve(root, setting);
  const error = () => new Error('persistence.outputDirectory must be relative to and contained in the project root');
  if (path.isAbsolute(setting) || !withinProject(root, requested)) throw error();

  // Check the existing prefix before creating any directories. Resolve symlinks before deciding containment.
  let existing = requested;
  while (!fs.existsSync(existing)) existing = path.dirname(existing);
  const output = path.join(fs.realpathSync(existing), path.relative(existing, requested));
  if (!withinProject(root, output)) throw error();
  return output;
}

export function checkOutputFiles(root, output) {
  const inputs = ['specification.json', 'config.json']
    .map((name) => path.join(root, 'specplan', name))
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.realpathSync(file));
  for (const name of outputNames) {
    const file = path.join(output, name);
    if (inputs.some((input) => path.relative(input, file) === '')) {
      throw new Error(`Output would overwrite an authoring input: ${file}`);
    }
    const status = fs.lstatSync(file, { throwIfNoEntry: false });
    if (status && !status.isFile()) throw new Error(`Output is not a regular file: ${file}`);
  }
}

export function outputIgnoreRules(root, output) {
  return outputNames.map((name) => {
    const relative = path.relative(root, path.join(output, name)).split(path.sep).join('/');
    if (/[\r\n]/.test(relative)) throw new Error('Cannot express an output path with a newline as a Git ignore rule');
    return '/' + relative.replace(/[\\ *?\[\]]/g, (char) => '\\' + char);
  });
}
