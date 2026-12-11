# Maintaining an existing graph

Reconcile against the current authoring graph, not the viewer projection or an empty template. Identify the changed source versions and their authority, then inspect the nodes and assertions that cite them, use changed definitions, or depend on a changed vocabulary entry. Leave unaffected records intact. A source excluded from the current review is not evidence that its claims were withdrawn.

## Apply the smallest semantic change

| Source change | Graph edit |
| --- | --- |
| Same object, renamed or refined | Keep the node ID. Update the label, description, kind, or evidence where supported. Recheck affected assertions if the object's meaning or kind changed. |
| Same object or claim, moved between documents | Replace stale locators with the new authoritative locators. Keep IDs if the identity and claim are unchanged. |
| Relationship introduced or corroborated | Add a new assertion for a new claim. For equivalent corroboration, add evidence to the existing assertion. |
| Same tracked claim gains a qualification | Keep the assertion ID when the source explicitly refines the same claim. Update the qualification and evidence. If distinct scopes or alternatives now coexist, retain the established assertion where its continuing identity is clear and assign separate IDs to the new claims. |
| Claim withdrawn, contradicted by a superseding source, or replaced | Remove the obsolete claim from the current graph, or revise it if the authoritative source instead retains it under a supported scope or status. Do not reuse its ID for a different claim. Only retain a historical claim if the intended graph covers that history and its status is represented. |
| Object split, merged, or replaced | Keep an old ID only for a demonstrably continuing object. Give distinct objects their own IDs. Review each incident assertion; do not bulk-retarget it to a successor without supporting evidence. |
| Navigation reorganized | Change `parent` independently of assertions. Repair parent references if a node is removed. |

A shared triple, a similar label, or a matching folder is not proof of continuity. Use governing IDs, explicit supersession or continuity statements, and purpose and scope. If a change cannot be classified, preserve still-supported records and report the uncertainty. Do not carry forward a claim known to be invalid or relabel an unrelated claim with its old ID. When the vocabulary changes, review affected records against the new definitions rather than mapping by display label.

## Check the edit before publishing a new map

- Review the authoring diff: explain added and retired IDs, changed evidence or qualifications, and navigation-only edits. Check incident assertions and navigation references for any removed node.
- Run the builder with `--check`, then perform [semantic review](./extracting-assertions.md#semantic-review) on the affected claims. Report any missing or conflicting sources and the scope not re-reviewed.
- Rebuild from the authoring files once validation passes. Use the [query CLI](./schema.md#querying-a-built-graph) to verify important claims and navigation changes separately. Do not claim that a previous generated map shows the new revision if a rebuild did not succeed.
