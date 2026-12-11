# Specplan graph contract v1

This is the authoring and interchange contract for Specplan, not the format accepted by the current Floorplan builder. The [JSON Schema](./contract.schema.json) defines structure, the [default configuration](./default-config.json) defines the vocabulary, and the modelling guides cover [identifying objects](./choosing-boundaries.md) and [extracting assertions](./extracting-assertions.md). None depends on a code scan.

## Authoring inputs

| Project-relative path | Purpose |
| --- | --- |
| `specplan/specification.json` | Authoritative project name, nodes and assertions. Validate against `#/$defs/graph`. |
| `specplan/config.json` | Optional project vocabulary and persistence settings. Validate against `#/$defs/config`. When absent, use the bundled defaults. |

Both files declare `"version": 1`. A project configuration **replaces** the bundled vocabulary rather than merging with it; copy any default entries the project intends to keep. Keys in `nodeKinds` and `predicates` are case-sensitive canonical identifiers. Labels and optional six-digit hex colors are presentation metadata; changing either does not rename a kind or predicate. Predicate descriptions define the relationship from A to B, `endpoints` describes its participant roles, and optional `foundation` records its external basis without asserting formal equivalence.

The [bundled configuration](./default-config.json) records the sixteen baseline predicates, their endpoint roles, and their foundations. Consult the project's supplemental predicate guidance when available. Endpoint semantics guide review; the engine does not infer a universal mapping from endpoint roles to configured node kinds.

## Nodes

| Field | Role |
| --- | --- |
| `id`, `kind`, `label` | Stable node identifier, configured kind, and display name. |
| `parent` | Optional existing node ID used only for board navigation. No parent means a top-level item. |
| `summary`, `details` | Optional short description and longer context. |
| `evidence` | Optional source locators supporting identification or definition of the node. |

IDs are case-sensitive, need not match labels, and must not encode mutable board placement. Several top-level nodes are allowed. Navigation parents form a forest: a node has at most one parent, and parent chains cannot loop. Reparenting changes presentation only; use an explicit `isPartOf` assertion when a source establishes composition.

## Assertions

| Field | Role |
| --- | --- |
| `id` | Stable assertion identifier, unique among assertions independently of node IDs. |
| `source`, `predicate`, `target` | Existing node ID, configured canonical predicate, existing node ID, in that direction. |
| `evidence` | One or more `{ "source": "…", "locator": "…" }` records. Here `source` is a document path, URL or citation key, not the assertion's source node. `locator` identifies the relevant section, clause, table row, or similar anchor. |
| `description` | Optional explanation that adds to the predicate definition. |
| `qualifications` | Optional nonempty object of project-defined JSON values. Preserve values verbatim, including unknown keys. |

Use qualifications such as `scope`, `condition`, `modality`, `status`, or `role` when needed. For example, a project may use `"modality": "optional"` or `"status": "planned"`. Treat missing qualifications as unspecified, not as evidence of completion or validation success. Projects should document the meaning and values of any qualification keys they rely on.

Different IDs can share the same source, predicate, and target. Do not deduplicate by triple, rewrite a predicate to its display label, materialize inverse edges, or compute inferred closure by default. Allow semantic cycles and self-assertions when supported by the vocabulary and source; they are independent of navigation cycles, which are invalid. Equivalent claims may share a single authored assertion with multiple evidence locators; the builder never decides equivalence itself.

## Validation and consumers

1. Validate JSON shape and version with the JSON Schema. Use the appropriate definition for each input; the top-level schema accepts either input for editor validation.
2. Check unique IDs within each collection, configured vocabulary membership, existing endpoints and parents, and acyclic parent chains. Report the input path and offending ID or field. Never silently discard an assertion.
3. Emit a versioned `graph.json` containing the validated source graph, resolved `vocabulary: { nodeKinds, predicates }` maps, and representation fingerprints. Layout may be attached as a separate projection; it never replaces canonical endpoints or IDs. If a board visually groups multiple assertions, its drill-down retains each original ID.
4. Read labels, colors and filter options from the emitted vocabulary. Missing colors use a deterministic fallback; filters use canonical IDs, not labels. The shared viewer groups visually coincident assertions by the projected source, target and predicate, then exposes each canonical assertion in the inspector. Cross-board links can appear on connectors; claims projected onto the same container are available on a more specific board or in the node inspector.

Structural validation does not establish that evidence supports a claim, that endpoint roles are correct, or that a scope qualifier is sufficient. Review those against the selected vocabulary and sources. Treat all graph text as data in the viewer; evidence locators do not request that the builder fetch or execute anything.

## Querying a built graph

Use the [query CLI](../scripts/query.mjs) with the generated `graph.json`, or import [`createSpecplanQuery`](../scripts/graph-query.mjs) for use in JavaScript. The same query implementation is available as `window.Specplan.query` in the viewer.

| CLI operation | Result |
| --- | --- |
| `node <id>` or `assertion <id>` | Original record, or `null` if not found. |
| `assertions [predicate]` | All original assertions, optionally filtered by canonical predicate. |
| `relationships <node-id> [predicate]` | Direct `incoming` and `outgoing` assertions, keeping original direction and evidence. Self-assertions appear in both lists. |
| `navigation [node-id]` | Parent and child IDs. Without an ID, returns the top-level node IDs as children. |
| `traverse <node-id> [incoming\|outgoing\|both] [predicate]` | Nodes and assertions reached by breadth-first traversal over semantic edges. Defaults to outgoing; navigation edges never participate. |
| `context <seed-id>...` | [Bounded context selection](./retrieving-context.md), optionally with local source excerpts. |
| `sources <project-root> <node\|assertion> <id>...` | [Local Markdown evidence resolution](./retrieving-context.md#resolve-citations) for specific records. |
| `freshness <project-root>` | Compare the built graph with current authoring inputs and effective vocabulary. |

The JavaScript form is `traverse(id, { direction, predicate, maxDepth })`. It includes the starting node, visits each node at most once, and returns each encountered assertion once even when both traversal directions are active. Unknown starting nodes return `null`.

## Representation freshness

The generated graph's `fingerprints` object records algorithm `version: 1` and SHA-256 digests of the authored graph and of the effective vocabulary, separately. Hashing ignores JSON whitespace and object member order, but preserves array order. Persistence settings do not change graph content and are not hashed. The authoring JSON Schema is unchanged.

`freshness` checks both the project inputs and the snapshot's embedded graph/vocabulary. It reports `fresh` (exit 0), `stale` with changed inputs or mismatched snapshot contents (exit 1), or `unknown` when fingerprints or readable, structurally valid project inputs are unavailable (exit 1). The check is read-only. It does not inspect the generated HTML, hash evidence documents, or verify matches between evidence and claims. A fresh representation still has `semantic: "not-checked"`.

## Persistence and compatibility

Authoring files and evidence references are separate from generated output. `persistence.outputDirectory` defaults to `specplan/generated`; the builder resolves it relative to the project root and rejects outside directories or paths that would overwrite authoring inputs. `persistence.git` defaults to `manual`. With `ignore-output`, `build.mjs <project-root> --ignore-rules` prints root-anchored ignore rules for the two generated files, not for the directory. In `manual` mode it prints no rules. The project can authorize applying those rules or maintain its own policy; the command does not edit `.gitignore` or change the index. Existing tracked outputs are not untracked.

Floorplan's architecture and generated graphs remain separate inputs; no implicit translation from imports or calls into semantic assertions is defined. The builders share the viewer and ELK assets, but neither accepts the other's authoring format.

## Example

```json
{
  "version": 1,
  "project": { "name": "Water reuse specification" },
  "nodes": [
    { "id": "reuse", "kind": "function", "label": "Reuse process water" },
    { "id": "filter", "kind": "entity", "label": "Fine filter", "parent": "reuse" }
  ],
  "assertions": [
    {
      "id": "wet-season-filtration",
      "source": "reuse",
      "predicate": "requires",
      "target": "filter",
      "evidence": [{ "source": "water-reuse.md", "locator": "Wet-season operation" }],
      "qualifications": { "scope": "wet season", "status": "planned" }
    },
    {
      "id": "maintenance-filtration",
      "source": "reuse",
      "predicate": "requires",
      "target": "filter",
      "evidence": [{ "source": "water-reuse.md", "locator": "Post-maintenance restart" }],
      "qualifications": { "condition": "First restart after maintenance" }
    }
  ]
}
```

The two records are independent claims. The navigation parent does not assert that the filter is a constituent of the reuse function.
