---
name: specplan
description: Create, update, validate, or query a specification graph grounded in authoritative project sources and a selected vocabulary. Use for requirements traceability, specification relationships, and maintaining an existing semantic map across source revisions.
---

# Specplan

Model identifiable specification objects and evidence-backed assertions. Documents supply evidence; files and folders do not determine the graph. Use the project's `specplan/config.json` when present; it replaces the [bundled vocabulary](./references/default-config.json). Do not silently add a missing predicate or change the project's vocabulary.

## Choose the operation

| Operation | Procedure |
| --- | --- |
| **Create** | Identify the reader's question and which source versions govern it. Use [choosing boundaries](./references/choosing-boundaries.md) to identify objects and assign stable IDs, [extracting assertions](./references/extracting-assertions.md) to record claims, and [writing descriptions](./references/writing-descriptions.md) for prose. Author `specplan/specification.json` against the [v1 contract](./references/schema.md). If a graph already exists, reconcile it instead of overwriting it. Validate, then build. |
| **Update** | Read the graph, selected vocabulary, and available source revisions. Follow [maintaining graphs](./references/maintaining-graphs.md) to edit the existing authoring graph and preserve identities. Validate the affected claims and dependencies on changed objects, then rebuild. Report identity-preserving edits, additions, removals, navigation changes, and unresolved items separately. |
| **Validate** | Run the builder with `--check` for JSON structure and graph integrity. Separately perform [semantic review](./references/extracting-assertions.md#semantic-review) against the authoritative sources; report what passed, what was not verified, and which claims lack support. Do not repair authoring files on a validation-only request. |
| **Query** | Use the [query CLI](./references/schema.md#querying-a-built-graph) for exact records or [bounded context and local evidence](./references/retrieving-context.md) for a task. Check [representation freshness](./references/schema.md#representation-freshness) separately from source review. Rebuilding cannot reconcile stale authoring data. On a read-only request, use current authored JSON if the build is stale or report the snapshot limitation without writing files. Treat navigation, assertions, and unresolved evidence separately. A traversal is not a new claim. |

For create and update, report unresolved claims outside the graph with their locators and why they were not represented. Follow the source's authority and scope; do not require file coverage or a fixed number of boards. When source code is relevant, distinguish observed behavior from intended behavior.

## Run the installed skill

Use the directory containing this file as `SPECPLAN_SKILL`, and the project containing the authoring files as `PROJECT_ROOT`. The standalone distribution includes the map assets and does not need Floorplan. With Node.js 18 or later and npm, install the locked runtime dependencies once into the skill directory before it becomes read-only:

```sh
npm ci --prefix "$SPECPLAN_SKILL" --omit=dev --ignore-scripts
```

```sh
node "$SPECPLAN_SKILL/scripts/build.mjs" "$PROJECT_ROOT" --check
node "$SPECPLAN_SKILL/scripts/build.mjs" "$PROJECT_ROOT"
node "$SPECPLAN_SKILL/scripts/query.mjs" "$PROJECT_ROOT/specplan/generated/graph.json" relationships NODE_ID
```

Use the reported output directory instead of `specplan/generated` when the project overrides it. The build emits `graph.json` and an offline `index.html`; no scanner, live server, or codebase is needed. Edit the authoring files, not generated output.
