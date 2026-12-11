# Install standalone Specplan

Use a versioned Specplan bundle and Node.js 18 or newer with npm. You do not need a Floorplan installation or a checkout of the development repository. The initial npm install needs access to the locked packages (through the npm registry or a populated cache). After that, the CLI and the generated map run offline.

## Verify and extract

On a system with `sha256sum` and `tar`, run these commands next to the downloaded archive and its companion digest (substitute the actual release version):

```sh
SPECPLAN_RELEASE=specplan-0.1.0-rc.1
sha256sum -c "$SPECPLAN_RELEASE.tar.gz.sha256"
tar -xzf "$SPECPLAN_RELEASE.tar.gz"
(cd "$SPECPLAN_RELEASE" && sha256sum -c SHA256SUMS)
```

The archive digest verifies the downloaded file; `SHA256SUMS` covers the unpacked runtime, metadata, assets, and license notices before npm adds dependencies. Obtain the digest from the same trusted release source. On other platforms, use an equivalent SHA-256 verifier and archive extractor; paths in the manifest are relative to the bundle root.

## Install for direct CLI use or Codex

For direct CLI use, keep the unpacked bundle wherever you prefer and set `SPECPLAN_SKILL` to its absolute `skills/specplan` directory. Install the locked runtime dependencies there:

```sh
npm ci --prefix "$SPECPLAN_SKILL" --omit=dev --ignore-scripts
```

For a local Codex skill, copy the **entire** unpacked `skills/specplan` directory to a new `.agents/skills/specplan` in your project or `~/.agents/skills/specplan` for personal use. Set `SPECPLAN_SKILL` to the final skill directory and run the same npm command there. Keep dependencies in that directory, not in the project being graphed. In Codex CLI or the IDE extension, select `$specplan` in a new session. See [Codex skill discovery](https://developers.openai.com/codex/skills).

The bundle also includes a local Codex marketplace manifest. To register the bundle in a client that supports local marketplace management, use `codex plugin marketplace add /absolute/path/to/EXTRACTED_BUNDLE`; then select Specplan in the supported desktop Plugins Directory. The marketplace can install a cached copy. Make sure the runtime dependencies are installed in the **actual** `skills/specplan` directory used by that client before invoking the builder. The direct skill installation above avoids the plugin cache and does not depend on marketplace features. See [local Codex marketplaces](https://developers.openai.com/plugins/build/plugins#how-local-marketplaces-work).

Run dependency setup before making the skill directory read-only. Once installed, the skill only needs write access to the project's generated-output directory when you build a map. No project files are required inside the skill directory.

## Build and query a project

Set `PROJECT_ROOT` to an absolute path for the project you are modelling. Author `specplan/specification.json` there and optionally `specplan/config.json` to replace the bundled vocabulary. For a minimal graph, save this as the specification:

```json
{
  "version": 1,
  "project": { "name": "Reading room policy" },
  "nodes": [{ "id": "policy", "kind": "entity", "label": "Reading room policy" }],
  "assertions": []
}
```

```sh
node "$SPECPLAN_SKILL/scripts/build.mjs" "$PROJECT_ROOT" --check
node "$SPECPLAN_SKILL/scripts/build.mjs" "$PROJECT_ROOT"
GRAPH="$PROJECT_ROOT/specplan/generated/graph.json"
node "$SPECPLAN_SKILL/scripts/query.mjs" "$GRAPH" freshness "$PROJECT_ROOT"
node "$SPECPLAN_SKILL/scripts/query.mjs" "$GRAPH" context policy --depth 1 --max-nodes 10 --sources "$PROJECT_ROOT"
```

Use the reported output directory if your configuration overrides it. Open the generated `index.html` in a browser; no live server is required. The installed skill's `references/schema.md` covers configuration and authoring, and `references/retrieving-context.md` documents queries, context limits, and supported Markdown locators.

Specplan does not run Floorplan's code scanner, software health checks, or local map server. Source resolution is limited to local Markdown headings; it does not fetch remote evidence or verify what the sources mean.
