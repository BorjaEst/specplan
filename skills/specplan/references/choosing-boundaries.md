# Choosing objects and navigation boundaries

Start with what the reader needs to distinguish or trace, not with a folder tree. Create a node when the sources identify an object that matters independently to the question: it has its own identity, definition, responsibility, obligations, or role in a material assertion. A requirement, a class of objects, an individual instance, a function, and a document describing them can warrant separate nodes.

## Identify objects

- **Use source identity first.** Prefer stable source identifiers that fit the [graph contract](./schema.md#nodes). Otherwise assign a stable graph ID and cite the source identity or defining clause. Do not derive identity from a filename, a title, an ordinal list position, or a board path.
- **Resolve aliases using evidence.** A title change or two references to the same governing identifier need not create another node. Keep separately governed versions or objects separate when collapsing them would lose meaning. Report uncertain matches rather than guessing.
- **Use the selected kind definitions.** Do not choose a kind simply because its label sounds close. Keep endpoints at the level the claim describes: a requirement is not the feature that realizes it, and a procedure is not a recorded execution.
- **Separate objects from their documents.** One specification can identify many objects, and several specifications can support one object. Keep a document only as a locator unless the document itself has an independent role in the graph.

For example, one public-service policy can define an intake service, a verification requirement, and a retention rule. An operating procedure may corroborate the intake service without defining a second service. The policy itself needs a node only if the graph is about such things as the policy's version, approval, or relationship to another policy.

## Choose navigation separately

Stop decomposing when more detail no longer serves the reader. A small graph can be flat. When boards help, choose one navigation parent per node based on how readers browse; it need not reflect specification ownership or semantic containment. A board move changes only `parent`. Add a composition assertion only when the source establishes composition and the selected vocabulary supports it.

Once the objects are identified, use [extracting assertions](./extracting-assertions.md) to decide which claims connect them.
