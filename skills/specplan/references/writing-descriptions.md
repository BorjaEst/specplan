# Writing graph descriptions

Use a recognizable noun phrase for a node label and make a summary explain what the object is, does, or specifies. Add details only to clarify boundaries, assumptions or meaning not apparent from its label and kind. Preserve domain terminology when replacing it would change the meaning.

| Field | Example |
| --- | --- |
| Label | Reuse process water |
| Summary | Returns treated wash water to the production line for non-potable use. |
| Details | Does not cover the separate potable-water system. |

For assertions, add a description only when it explains something beyond the source, predicate, and target. Keep the canonical predicate in its own field, cite supporting material in `evidence`, and represent material limits in `qualifications` even if they are also mentioned in prose. For example, “The fine filter is required during wet-season operation” should carry a wet-season scope, not rely on the reader opening a note.

Use “planned,” “optional,” “prohibited,” or “unresolved” when supported; do not make a qualified or proposed relationship read like an established unconditional fact. Prefer precise clause or section locators over references to an entire document. Leave optional prose absent when it adds nothing; no per-file or per-route descriptions are required.

When a source renames an object that keeps its identity, update the label without changing the node ID. Avoid embedding mutable source paths or board names in descriptions. If multiple sources use different names, use the governing name and mention an alternate only when it helps readers match the source.
