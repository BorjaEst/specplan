import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../tools/package-specplan.mjs', import.meta.url));
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

test('standalone distribution contains just Specplan, complete local imports and license notices', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'specplan-package-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const pack = () => spawnSync(process.execPath, [cli, 'delivery'], { cwd: temp, encoding: 'utf8' });
  const result = pack();
  assert.equal(result.status, 0, result.stderr);
  const bundle = result.stdout.trim();
  assert.equal(path.dirname(bundle), path.join(temp, 'delivery'));
  const root = path.join(bundle, 'skills', 'specplan');
  const packageJson = read(path.join(root, 'package.json'));
  const lock = read(path.join(root, 'package-lock.json'));
  const manifest = read(path.join(bundle, '.codex-plugin', 'plugin.json'));
  const marketplace = read(path.join(bundle, '.agents', 'plugins', 'marketplace.json'));
  assert.equal(manifest.name, 'specplan');
  assert.equal(manifest.version, packageJson.version);
  assert.equal(manifest.version, lock.version);
  assert.equal(lock.packages[''].version, manifest.version);
  assert.equal(manifest.version, read(new URL('../skills/specplan/package.json', import.meta.url)).version);
  assert.equal(manifest.requires_local_executor, true);
  assert.deepEqual(fs.readdirSync(path.join(bundle, manifest.skills)), ['specplan']);
  assert.ok(fs.existsSync(path.join(bundle, manifest.interface.logo)));
  assert.equal(marketplace.plugins[0].name, manifest.name);
  assert.deepEqual(marketplace.plugins[0].source, { source: 'local', path: './' });

  const files = fs.readdirSync(bundle, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(bundle, path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'));
  assert.ok(!files.some((file) => /node_modules|(^|\/)floorplan\/|serve\.mjs|scan\.mjs|\.claude-plugin/.test(file)));
  const checksums = fs.readFileSync(path.join(bundle, 'SHA256SUMS'), 'utf8').trimEnd().split('\n');
  assert.deepEqual(checksums.map((line) => line.slice(66)), files.filter((file) => file !== 'SHA256SUMS').sort());
  for (const line of checksums) {
    const file = path.join(bundle, line.slice(66));
    assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'), line.slice(0, 64));
  }
  for (const license of ['LICENSE', 'NOTICE.md', 'assets/vendor/elkjs-LICENSE.md',
    'assets/vendor/fonts/inter-LICENSE.txt', 'assets/vendor/fonts/jetbrains-mono-LICENSE.txt']) {
    assert.ok(fs.readFileSync(path.join(root, license), 'utf8').trim(), license);
  }
  assert.equal(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8'), fs.readFileSync(new URL('../LICENSE', import.meta.url), 'utf8'));

  for (const file of files.filter((name) => name.endsWith('.mjs'))) {
    const absolute = path.join(bundle, file);
    const script = fs.readFileSync(absolute, 'utf8');
    for (const [, specifier] of script.matchAll(/(?:\bfrom\s+|import\()(['"][^'"]+['"])/g)) {
      const target = specifier.slice(1, -1);
      if (target.startsWith('node:') || target === 'ajv/dist/2020.js') continue;
      assert.ok(target.startsWith('.'), `${file}: ${target}`);
      const local = path.relative(root, path.resolve(path.dirname(absolute), target));
      assert.ok(!local.startsWith('..' + path.sep) && !path.isAbsolute(local), `${file}: ${target}`);
      assert.ok(fs.existsSync(path.join(root, local)), `${file}: ${target}`);
    }
  }

  const again = pack();
  assert.equal(again.status, 1);
  assert.match(again.stderr, /Distribution already exists/);
  assert.equal(fs.readFileSync(path.join(bundle, 'SHA256SUMS'), 'utf8').trimEnd().split('\n').length, checksums.length);
});
