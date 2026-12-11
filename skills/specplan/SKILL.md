---
name: specplan
description: Model a specification as a navigable graph of identifiable objects and evidence-backed assertions using a project-selected vocabulary.
---

# Specplan

Use Specplan to map a specification, trace a requirement to its realization or validation, or show how independently described objects relate. Specifications, standards, policies, designs and other authoritative sources can be modelled without a codebase.

## Authoring workflow

1. Establish the question the graph should answer and the relevant source material. For an update, read the current graph first; retain stable IDs for unchanged objects and claims.
2. Read the [schema](./references/schema.md). Use the project's configuration if present; otherwise use the [default vocabulary](./references/default-config.json). Do not use a default predicate that a project profile has removed.
3. Identify objects and their definitions using [choosing boundaries](./references/choosing-boundaries.md). Give them stable IDs and use navigation parents only to make browsing easier.
4. Record assertions with canonical direction, evidence locators and material qualifications. Use [writing descriptions](./references/writing-descriptions.md) for node and assertion prose. Report unsupported or ambiguous claims rather than inventing a predicate, endpoint or source.
5. Run the Specplan build with `--check` to validate structure and references. Check the meaning of each assertion against the vocabulary and source. Report what is unresolved or outside scope, and distinguish coverage of the selected sources from coverage of the entire project.
6. Build the map and report the output location. Use the query tool when the reader needs exact assertion records rather than the visual projection.

Do not require a fixed number of boards, a file-coverage threshold, or software health checks. If code is available, treat it as an optional source and distinguish observed behavior from intended behavior. Specplan does not require the Floorplan scanner.

## Build and query

From the Specplan repository, install the engine dependency once (Node 18 or later):

```sh
npm ci --prefix skills/specplan --omit=dev --ignore-scripts
```

For each project, pass its root to the [builder](./scripts/build.mjs). Omit the root to use the current directory. These two examples each contain a project-relative `specplan/specification.json`:

```sh
node skills/specplan/scripts/build.mjs tests/fixtures/specplan-default --check
node skills/specplan/scripts/build.mjs tests/fixtures/specplan-default
node skills/specplan/scripts/build.mjs tests/fixtures/specplan-custom
node skills/specplan/scripts/query.mjs tests/fixtures/specplan-custom/maps/shore/graph.json relationships north crossChecks
```

Open the generated `index.html` in a browser. The default example writes to `specplan/generated/`; the shore monitoring example uses its own vocabulary and writes to `maps/shore/`. Use the predicate menu to filter the canvas and select an edge to inspect the individual assertions it represents. The page works offline and does not include Floorplan's AI, software health, or server panels. See the [query contract](./references/schema.md#querying-a-built-graph) for lookup and traversal operations.
