---
name: specplan
description: Model a specification as a navigable graph of identifiable objects and evidence-backed assertions using a project-selected vocabulary.
---

# Specplan

**Implementation status:** Authoring contract draft. You can model JSON with this skill now, but the current Floorplan builder and viewer do not consume it.

Use Specplan to map a specification, trace a requirement to its realization or validation, or show how independently described objects relate. Specifications, standards, policies, designs and other authoritative sources can be modelled without a codebase.

## Authoring workflow

1. Establish the question the graph should answer and the relevant source material. For an update, read the current graph first; retain stable IDs for unchanged objects and claims.
2. Read the [schema](./references/schema.md). Use the project's configuration if present; otherwise use the [default vocabulary](./references/default-config.json). Do not use a default predicate that a project profile has removed.
3. Identify objects and their definitions using [choosing boundaries](./references/choosing-boundaries.md). Give them stable IDs and use navigation parents only to make browsing easier.
4. Record assertions with canonical direction, evidence locators and material qualifications. Use [writing descriptions](./references/writing-descriptions.md) for node and assertion prose. Report unsupported or ambiguous claims rather than inventing a predicate, endpoint or source.
5. Validate structure and references, then check the meaning of each assertion against the vocabulary and source. Report what is unresolved or outside scope, and distinguish coverage of the selected sources from coverage of the entire project.

Do not require a fixed number of boards, a file-coverage threshold, or software health checks. If code is available, treat it as an optional source and distinguish observed behavior from intended behavior. Do not pass Specplan inputs to Floorplan or claim a preview was generated if only the source graph was authored.
