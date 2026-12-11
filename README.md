# Specplan

Specplan is a specification-first graph skill and local CLI. It maps independently identifiable objects and evidence-backed assertions, then lets you validate, explore, and retrieve bounded context without scanning a codebase.

- Author a graph against the [v1 contract](skills/specplan/references/schema.md) and use the bundled vocabulary or define your own.
- Build an offline interactive map. Inspect original assertion IDs, evidence, and qualifications even when the viewer groups edges.
- Query relationships and navigation separately. Select context using explicit bounds and resolve supporting Markdown sections.
- Reconcile source changes without discarding stable identities. Check whether a built snapshot matches current authoring inputs independently of semantic review.

## Install

The standalone **0.1.0-rc.1** release candidate is prepared locally; it has not been published. Build the candidate from this checkout:

```sh
node tools/package-specplan.mjs dist --archive
```

This produces an unpacked bundle, a versioned archive, and a SHA-256 digest for the archive. Node.js 18+ is required; creating the archive also requires GNU tar. Use the [standalone installation guide](docs/specplan-install.md) to verify and install it for Codex or direct CLI use. The installed skill does not need this repository or a Floorplan installation.

## Learn and contribute

- [Skill instructions](skills/specplan/SKILL.md) · [Context and evidence guide](skills/specplan/references/retrieving-context.md) · [Worked multi-document example](examples/specplan-library-desk/README.md)
- [Build and release procedure](docs/specplan-release.md) · [Third-party notices](docs/specplan-attribution.md) · [MIT license](LICENSE)

[Floorplan](FLOORPLAN.md) remains available in this repository as a separate legacy skill with its scanner, software analysis, and checkout plugin metadata. Specplan's Codex marketplace and plugin metadata are in the standalone bundle, not the legacy checkout manifests.
