# Prepare a Specplan release

Specplan's version is independent of the legacy Floorplan manifests. The version in `skills/specplan/package.json` is the release source of truth; the packager checks its lockfile and uses that version in the directory, archive, and Codex manifest. The initial candidate is `0.1.0-rc.1`.

1. Set the intended Specplan package version, update the corresponding lockfile with npm, and update any versioned installation examples. Do not bump the Floorplan manifests or regenerate its historical release fingerprints for a Specplan release.
2. Run the repository and distribution tests (see below).
3. From a clean checkout of the intended release revision, build the release artifacts on Linux with Node.js 18+ and GNU tar:

   ```sh
   node tools/package-specplan.mjs dist --archive
   ```

   Use a new output directory for another build of the same version; the packager refuses to overwrite an existing candidate. Without `--archive`, it stages the same installable directory on any supported development platform. The tar step normalizes ordering, ownership, permissions, and timestamps; compare archives built with the same toolchain for byte reproducibility.

4. Verify the archive and unpacked checksums, then follow the [standalone install guide](specplan-install.md) against a project outside the checkout. The bundle contains one Codex skill, the lockfile, required viewer assets, an offline map renderer, release notices, and a local Codex marketplace. It contains neither npm modules nor the Floorplan skill. The single checkout-specific viewer binding is replaced by local imports at staging time; the actual shared sources are copied, not maintained separately.
5. Review the notes and decide whether to promote the candidate, tag the source revision, and attach the archive and its digest to a release. Publication and tagging are manual release-owner actions. Do not upload the unpacked folder after installing dependencies.

## Checks

```sh
npm ci --prefix skills/specplan --ignore-scripts
npm test
npx --prefix skills/specplan playwright install --only-shell chromium
node --test tests/browser/specplan.mjs
```

The browser integration test assembles and extracts the actual archive, installs the locked runtime dependencies, then builds and queries independent projects using the installed skill. CI runs it on Linux. For a Codex release, also smoke-test discovery and invocation in the intended desktop/CLI client using its actual installed skill path.
