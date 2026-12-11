# Choosing objects and navigation boundaries

Start with what the reader needs to distinguish or trace, not with a folder tree. Create a node when an object is identifiable independently and materially helps answer the graph's question. A requirement, a class of objects, an individual instance, a function, and a document describing them can warrant separate nodes. A heading or storage location alone is not a reason to create a node.

## Identify objects

- Prefer stable identifiers from the source when available. Resolve synonyms to one object only when they denote the same thing. Keep separately governed versions or objects separate when collapsing them would lose meaning.
- Separate an object from a clause that defines it when both have a role in the graph. Use a source locator instead of a document node when the document is only needed as evidence.
- Separate specification, realization, and execution. For example, a test plan linked using `validatedBy` does not prove that the test ran or passed.
- Stop decomposing when the distinctions no longer serve the reader. A small graph can be flat. When boards help, choose one navigation parent per node; represent other relevant groupings or composition only through supported semantic assertions.

## Identify assertions

1. Read the source in context and distinguish normative statements, observed facts, proposed options, examples, and rationale.
2. Resolve both endpoints. Select the most specific configured predicate whose definition and endpoint roles match the source, then record it in canonical direction.
3. Record the supporting locator and any scope, condition, status, modality or role that would change the interpretation. An example in one environment is not evidence that the relationship holds everywhere.
4. Reuse an assertion ID for an unchanged claim. Add corroborating locators to the same claim; give material alternatives or independently scoped claims their own IDs. Do not manufacture a reverse assertion for navigation.
5. Report ambiguities and vocabulary gaps separately. Extend the project vocabulary only when a distinct relationship is justified; define its direction, roles and distinction from existing predicates before adopting it.

For example, grouping a fine filter under a water-reuse function makes it easier to find. A statement that the process needs that filter during the wet season supports a scoped `requires` assertion. Neither fact establishes `isPartOf`.
