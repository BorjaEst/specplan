# Extracting assertions and reviewing meaning

Use the selected project vocabulary and the [assertion contract](./schema.md#assertions). Extract what the source establishes, not every plausible link between the objects it mentions.

## Decide what to record

1. **Identify the claim in context.** Separate requirements, definitions, and observed outcomes from examples, rationale, and proposals. Prefer the authority governing this claim and scope. If two applicable sources disagree and neither takes precedence, record the conflict outside the graph; do not choose by filename or recency alone.
2. **Resolve both participants.** Name the source and target by stable node ID. Read the predicate definition as A → B, including its endpoint roles. Rewrite the source sentence into that direction before recording it. Do not add a reversed assertion merely to enable reverse navigation.
3. **Choose the closest exact meaning, not the closest label.** An optional tool is not a prerequisite; assigned responsibility does not establish fulfillment; a test plan does not establish a test result. Several predicates between the same endpoints can be valid if each adds a distinct supported claim. If no configured predicate represents the claim, leave it unresolved rather than changing the vocabulary.
4. **Cite the smallest sufficient evidence.** Record the document and a resolvable clause, section, table row, or similar anchor. Include more than one locator if one defines a participant and another establishes the link, or if a separate clause supplies its governing exception. Resolve references to the intended version when the edition matters. A whole-document citation or a shared keyword is not enough if it leaves the claim uncheckable.
5. **Preserve applicability.** Record relevant conditions, exceptions, scope, status, and modality in structured qualifications using project conventions. Preserve independently scoped alternatives as separate assertions. Consolidate only equivalent claims with equivalent applicability, keeping their supporting locators. Do not turn a prohibition, proposed plan, or optional behavior into an unqualified positive assertion. If the selected vocabulary and qualification conventions cannot represent the statement without misleading readers, report it instead.

## Semantic review

The builder checks JSON shape and graph integrity. Review meaning separately; a successful build does not verify the evidence. For each new or affected claim, check:

| Check | Review question |
| --- | --- |
| Source fidelity | Does the cited version actually state the claim, or is it an example, a proposal, a narrower statement, or a historical record? |
| Predicate and direction | Would reading the configured definition from the source node to the target node state the same claim? |
| Abstraction | Do the endpoints represent the objects the source means, rather than a document about them, a parent board, or a different version? |
| Evidence and qualifications | Can someone resolve the locator and recover the claim plus any restrictions or alternatives that matter? |
| Redundancy | Are apparent duplicates actually separate claims? Has an inverse, implied link, or broader paraphrase been recorded as though explicit? |

Report unsupported, conflicting, or ambiguous claims outside the canonical graph. Give the candidate claim, known participants, source locators, and what is missing or disputed; identify the authoritative evidence or vocabulary decision that would resolve it. For validation-only work, flag already-present unsupported claims without editing them. Do not present unresolved claims or unreviewed sources as validated.
