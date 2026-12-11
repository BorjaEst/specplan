import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const repo = fileURLToPath(new URL('../', import.meta.url));
const skill = path.join('skills', 'specplan');
const shared = path.join('skills', 'floorplan', 'assets');
const repository = 'https://github.com/BorjaEst/specplan';
const description = 'Build and query evidence-backed specification graphs with a configurable vocabulary.';
const checksum = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function write(root, relative, contents) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

function writeJson(root, relative, value) {
  write(root, relative, JSON.stringify(value, null, 2) + '\n');
}

function copy(source, root, relative = source) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.cpSync(path.join(repo, source), file, { recursive: true, errorOnExist: true, force: false });
}

function filesIn(root, under = '') {
  return fs.readdirSync(path.join(root, under), { withFileTypes: true })
    .flatMap((entry) => {
      const file = under ? under + '/' + entry.name : entry.name;
      if (entry.isDirectory()) return filesIn(root, file);
      if (!entry.isFile()) throw new Error(`Unexpected non-file in distribution: ${file}`);
      return [file];
    });
}

function assemble(root, { name, version }) {
  // Copy only the installed skill, never the checkout, node_modules or Floorplan's plugins.
  for (const entry of ['SKILL.md', 'references', 'assets/logo.png', 'package.json', 'package-lock.json']) {
    copy(path.join(skill, entry), root);
  }
  for (const script of fs.readdirSync(path.join(repo, skill, 'scripts'))) {
    if (script !== 'viewer-runtime.mjs' && script.endsWith('.mjs')) copy(path.join(skill, 'scripts', script), root);
  }
  for (const asset of ['render-viewer.mjs', 'page-safety.mjs', 'viewer.html', 'vendor']) {
    copy(path.join(shared, asset), root, path.join(skill, 'assets', asset));
  }
  // The only environment-specific binding. The installed build has no checkout fallback.
  write(root, path.join(skill, 'scripts', 'viewer-runtime.mjs'),
    "export { renderViewer } from '../assets/render-viewer.mjs';\n"
    + "export { withPolicy } from '../assets/page-safety.mjs';\n");
  copy('LICENSE', root);
  copy('LICENSE', root, path.join(skill, 'LICENSE'));
  copy('docs/specplan-attribution.md', root, path.join(skill, 'NOTICE.md'));
  copy('docs/specplan-install.md', root, 'README.md');

  const logo = './skills/specplan/assets/logo.png';
  writeJson(root, '.codex-plugin/plugin.json', {
    name, version, description, license: 'MIT',
    author: { name: 'BorjaEst', url: repository },
    homepage: repository, repository, skills: './skills/', requires_local_executor: true,
    interface: {
      displayName: 'Specplan',
      shortDescription: 'Build and query specification graphs',
      developerName: 'BorjaEst',
      category: 'Developer Tools',
      composerIcon: logo,
      logo,
      brandColor: '#16264C',
    },
  });
  writeJson(root, '.agents/plugins/marketplace.json', {
    name,
    interface: { displayName: 'Specplan local' },
    plugins: [{
      name, source: { source: 'local', path: './' },
      policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
      category: 'Developer Tools',
    }],
  });

  const sums = filesIn(root).sort().map((file) => `${checksum(path.join(root, file))}  ${file}`);
  write(root, 'SHA256SUMS', sums.join('\n') + '\n');
}

function packageSpecplan(output, archive) {
  const manifest = JSON.parse(fs.readFileSync(path.join(repo, skill, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(repo, skill, 'package-lock.json'), 'utf8'));
  const { name, version } = manifest;
  const semver = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
  if (name !== 'specplan' || !semver.test(version) || lock.name !== name || lock.version !== version) {
    throw new Error('Specplan package name and SemVer version must match its lockfile');
  }
  const folder = `${name}-${version}`;
  const archiveName = folder + '.tar.gz';
  const delivery = archive ? [folder, archiveName, archiveName + '.sha256'] : [folder];
  fs.mkdirSync(output, { recursive: true });
  for (const entry of delivery) {
    if (fs.lstatSync(path.join(output, entry), { throwIfNoEntry: false })) {
      throw new Error(`Distribution already exists: ${path.join(output, entry)}`);
    }
  }
  const staging = fs.mkdtempSync(path.join(output, '.specplan-'));
  try {
    assemble(path.join(staging, folder), manifest);
    if (archive) {
      // GNU tar provides stable ordering, ownership, permissions and timestamps for release archives.
      const tar = execFileSync('tar', [
        '--sort=name', '--format=ustar', '--mtime=@0', '--owner=0', '--group=0', '--numeric-owner',
        '--mode=u+rwX,go+rX,go-w', '-cf', '-', '-C', staging, folder,
      ], { maxBuffer: 32 * 1024 * 1024 });
      const archiveFile = path.join(staging, archiveName);
      fs.writeFileSync(archiveFile, gzipSync(tar, { level: 9 }));
      write(staging, archiveName + '.sha256', `${checksum(archiveFile)}  ${archiveName}\n`);
    }
    for (const entry of delivery) fs.renameSync(path.join(staging, entry), path.join(output, entry));
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  for (const entry of delivery) console.log(path.join(output, entry));
}

const args = process.argv.slice(2);
const directories = args.filter((arg) => !arg.startsWith('-'));
const usage = 'Usage: node tools/package-specplan.mjs [output-directory] [--archive]';
try {
  if (args.includes('--help')) console.log(usage);
  else if (directories.length > 1 || args.some((arg) => arg.startsWith('-') && arg !== '--archive')) throw new Error(usage);
  else packageSpecplan(path.resolve(directories[0] ?? path.join(repo, 'dist')), args.includes('--archive'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
