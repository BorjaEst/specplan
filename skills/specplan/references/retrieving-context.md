# Retrieving bounded specification context

Choose seeds and predicates for the task, not by an engine ranking. For example, a review of verification methods may select only `validatedBy`; a responsibility review may instead select `allocatedTo`. A reachable record is not automatically relevant, and traversing an assertion does not create a new assertion.

## Select records

```sh
node skills/specplan/scripts/query.mjs "$GRAPH" context SEED_ID OTHER_SEED_ID \
  --predicate PREDICATE_ID --kind NODE_KIND --direction both --depth 2 \
  --max-nodes 12 --max-assertions 20 --sources "$PROJECT_ROOT"
```

- Supply one or more node IDs. Repeat `--predicate` or `--kind` to allow multiple values within that filter; omission permits every value. Seeds are included even when their kinds differ from the filter. Other kinds are neither selected nor used as hidden intermediaries.
- Defaults are outgoing traversal, depth 2, at most 50 nodes and 100 assertions. Depth 0 returns seeds only; zero assertions also prevents traversal. The node limit must accommodate all distinct seeds.
- Traversal is breadth-first: distinct seeds in request order, then outgoing before incoming when both are selected, with authored assertion order within each direction. It does not follow navigation parents. An assertion keeps its original direction, ID, evidence, and qualifications. Self-edges and cycles terminate; independently identified parallel claims remain separate.
- A claim is returned only when both endpoints fit the selected subgraph. If an assertion cannot fit, it does not lead to additional nodes. `truncated.nodes` and `truncated.assertions` report omitted eligible expansions due to their respective budgets. Direction, depth, and filters define the search boundary; excluded material outside that boundary is not reported as truncation.
- The same selection is available as `createSpecplanQuery(graph).selectContext(seedIds, { predicates, nodeKinds, direction, maxDepth, maxNodes, maxAssertions })` in Node and in the viewer's query API. It does not read files.

## Resolve citations

Use `--sources "$PROJECT_ROOT"` with context selection, or resolve evidence for known records directly:

```sh
node skills/specplan/scripts/query.mjs "$GRAPH" sources "$PROJECT_ROOT" assertion ASSERTION_ID
node skills/specplan/scripts/query.mjs "$GRAPH" sources "$PROJECT_ROOT" node NODE_ID
```

The resolver accepts explicit project-relative Markdown paths (`.md`, `.markdown`) and unique heading titles, optionally written with leading Markdown hashes. It also accepts a simple `#slug` (lowercase heading, punctuation removed except hyphens and underscores, spaces replaced with hyphens). It does not guess among duplicate headings, look for a similarly named file elsewhere, or interpret host-specific custom anchor IDs, clause IDs, table cells, and external citation keys. It does not fetch URLs or follow links found in an excerpt. Files must resolve inside the supplied project root.

A resolved section includes its file, heading, line range, and bounded Markdown excerpt. Each unique file/section appears once and retains every original citation with record type, record ID, and evidence index. Excerpts stop at the next heading of the same or higher level and are capped at 4,000 UTF-16 code units per section and 24,000 total; `truncated` flags shorter or omitted text without dropping the citation. Use the line range to read further if necessary. Unresolved entries report the reason and any candidate heading lines; resolution success establishes a location, not that the source supports the claim.

## Check the snapshot before using it

```sh
node skills/specplan/scripts/query.mjs "$GRAPH" freshness "$PROJECT_ROOT"
```

Inspect the [freshness result](./schema.md#representation-freshness). If the build is stale but authoring is current, rebuild when allowed. If the authoring graph no longer represents the sources, reconcile it first; a fresh build cannot establish semantic freshness. Older graphs can still be queried, but freshness is unknown until rebuilt.
