# Worked lifecycle: library reservation desk

This fictional specification asks: **What controls apply at handover, who is responsible, and how is verification reviewed?**

## Create and review the baseline

Read the governing [desk policy](sources/desk-policy.md) and [operating procedure](sources/operating-procedure.md). Apply the project's [selected vocabulary](specplan/config.json), which uses four local node kinds and only three of the bundled predicates. It replaces the defaults.

The [baseline graph](specplan/specification.json) has five objects in two documents. The desk is one object supported by both documents, not two nodes. The policy supplies the necessity claim; the procedure supplies a responsibility claim. The monthly review exists as a node, but the sources do not yet identify a control it validates. The board hierarchy creates no assertions.

## Reconcile revision 2

The [revised desk policy](revision/sources/desk-policy.md) replaces the original policy. The [receipt register](revision/sources/receipt-register.md) takes over the receipt definition. The operating procedure and its evidence remain current. The [reconciled graph](revision/specification.json) reflects these source changes plus one editorial navigation move:

| Change | Graph result |
| --- | --- |
| The desk is renamed; verification is refined. | Keep `SVC-01` and `CTRL-10`. Update the desk label and verification summary, and point to the revised policy headings. |
| Verification is required only in staffed handovers. | Keep `DESK-VERIFY`: the policy explicitly refines the same tracked claim. Change its scope from all handovers to staffed handovers. |
| Receipt retention moves; its responsibility assignment is withdrawn. | Keep `CTRL-20` and cite the receipt register. Remove `RECEIPT-OWNER`; do not infer a new owner. |
| Monthly review is designated as the validation method. | Add `REVIEW-METHOD` from `CTRL-10` to `CHECK-02` with staffed-handover scope. It represents the method, not a result. |
| The circulation team is moved to the top board for browsing. | Remove `TEAM-01.parent`. The `VERIFY-OWNER` assertion and its evidence do not change. |

**Unresolved:** [Open coordination question](revision/sources/desk-policy.md#open-coordination-question) mentions possible help from an unidentified partner desk. Neither the partner nor an assigned responsibility is established, so no node or assertion was added. The withdrawn receipt assignment is a separate, resolved removal, not a candidate to retain pending a replacement.

**Vocabulary limit:** The procedure says the circulation team handles patron transactions at the desk. The graph retains that context in the team description; the selected profile has no predicate for service activity at a desk. It is not a prerequisite or a separate allocation.

## Build and query both versions

From the development repository root, run `npm ci --prefix skills/specplan --omit=dev --ignore-scripts`, then use the following POSIX commands. With a [standalone install](../../docs/specplan-install.md), replace the script paths with those in your installed skill. The commands save the baseline together with its source versions before applying the revision to the working copy; the checked-in snapshots are not modified.

```sh
DEMO_ROOT=$(mktemp -d)
cp -R examples/specplan-library-desk/sources examples/specplan-library-desk/specplan "$DEMO_ROOT/"
node skills/specplan/scripts/build.mjs "$DEMO_ROOT" --check
node skills/specplan/scripts/build.mjs "$DEMO_ROOT"
mkdir "$DEMO_ROOT/baseline"
cp -R "$DEMO_ROOT/sources" "$DEMO_ROOT/specplan" "$DEMO_ROOT/baseline/"

cp examples/specplan-library-desk/revision/sources/*.md "$DEMO_ROOT/sources/"
cp examples/specplan-library-desk/revision/specification.json "$DEMO_ROOT/specplan/"
node skills/specplan/scripts/build.mjs "$DEMO_ROOT" --check
node skills/specplan/scripts/build.mjs "$DEMO_ROOT"

node skills/specplan/scripts/query.mjs "$DEMO_ROOT/baseline/specplan/generated/graph.json" assertion DESK-VERIFY
node skills/specplan/scripts/query.mjs "$DEMO_ROOT/specplan/generated/graph.json" assertion DESK-VERIFY
node skills/specplan/scripts/query.mjs "$DEMO_ROOT/specplan/generated/graph.json" relationships CTRL-10
node skills/specplan/scripts/query.mjs "$DEMO_ROOT/specplan/generated/graph.json" assertion RECEIPT-OWNER
node skills/specplan/scripts/query.mjs "$DEMO_ROOT/specplan/generated/graph.json" navigation TEAM-01
```

Open `baseline/specplan/generated/index.html` and `specplan/generated/index.html` under the temporary project. The two `DESK-VERIFY` records have the same ID and direction but different scope and evidence. The revised relationships for `CTRL-10` include incoming `DESK-VERIFY` and outgoing `VERIFY-OWNER` and `REVIEW-METHOD`. The retired assertion lookup returns `null`; the team's navigation parent is now `null` even though the team still carries out verification.

## Retrieve bounded, evidence-backed context

To review which control the desk requires and how that control is verified, use both as seeds and restrict predicates to necessity and validation:

```sh
DEMO_GRAPH="$DEMO_ROOT/specplan/generated/graph.json"
node skills/specplan/scripts/query.mjs "$DEMO_GRAPH" freshness "$DEMO_ROOT"
node skills/specplan/scripts/query.mjs "$DEMO_GRAPH" context SVC-01 CTRL-10 \
  --predicate requires --predicate validatedBy --direction outgoing --depth 1 \
  --max-nodes 3 --max-assertions 2 --sources "$DEMO_ROOT"
```

The revised context returns the desk, the verification control, and the monthly sample review, with only `DESK-VERIFY` and `REVIEW-METHOD` and their staffed-handover qualifications. Its evidence spans the policy and operating procedure. The shared policy heading for the desk and its requirement appears once with two citations. The allocation relationship is deliberately outside this request; it is not missing from the graph.
