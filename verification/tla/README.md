# Map contracts, TLA-ts model

`mapContracts.tla.ts` model-checks the pure frontend helpers in
`src/mapContracts.js` with TLA-ts 0.0.22. The model imports the real functions
directly from `../../src/mapContracts.js`; no production logic is copied or
re-exported through an adapter. `src/mapContracts.js` has no DOM access at
import time, so TLA-ts compiles and executes it unchanged.

## Run

From the repository root:

```sh
bun run formal
```

The script is `tla "verification/tla/*.tla.ts" -noTE`. TLA-ts 0.0.22 is
installed as a dev dependency and patched through `patches/tla@0.0.22.patch`
(Windows path resolution).

Last run on Windows (Bun 1.4.4, Node 26.15.1, TLA-ts 0.0.22):

```text
Model checking completed. No error has been found.
11890 states generated, 576 distinct states found, 0 states left on queue.
The depth of the complete state graph search is 7.
```

No exported action or invariant was skipped by TLA-ts.

## Model

TLA-ts checks a finite state machine. Top-level `let` bindings are state,
exported functions that assign state are actions, and zero-argument exported
booleans are invariants.

State variables:

- `mode`: `"purity" | "weights" | "query"`.
- `token`: 13 purity tokens (`RP_Pure`, `rp_pure`, `pure`, `PURE`,
  `RP_Impure`, `RP_Inpure`, `rp_impure`, `rp_inpure`, `impure`, `inpure`,
  `RP_Normal`, `normal`, `unknown`).
- `forced`: 9 explicit-multiplier codes, mapped inside the model to
  `none`, `0`, `0.5`, `0.79`, `0.8`, `1`, `1.5`, `1.51`, `2`.
- `weights`: `{ iron, copper, gaspillar }`, each `-1 | 0 | 1`.
- `sigma`: `0 | 50 | 100 | 150` metres.
- `limitCode`: `"zero" | "one" | "eight" | "inf"`, mapped inside the model to
  `0`, `1`, `8`, `Infinity`.

Actions switch mode (`workOnPurity`, `workOnWeights`, `workOnQuery`) and pick
one input (`pickToken`, `pickForced`, `pickWeight`, `pickSigma`, `pickLimit`).
Each input action is guarded by `mode`. Switching mode resets the fields that
the new mode does not vary, so the reachable state space is the sum of the
per-mode spaces instead of their product:

- purity mode: 13 tokens x 9 forced codes = 117 states;
- weights mode: 3^3 weight maps = 27 states (includes the initial state);
- query mode: 27 weight maps x 4 sigma x 4 limit codes = 432 states.

Total: 576 distinct states. Query invariants apply in `query` mode; the purity
and weight invariants are evaluated in every state. Every mode is reachable
from the initial state.

## Fixture

`nearbyWeightedNodes` is called with a 10-node fixture around the origin
(`selectedResult = { x: 0, y: 0 }`). Coordinates are game centimetres, so the
3-4-5 triangles give exact integer distances in metres:

| #   | resource  | x     | y      | z   | purity    | purityMultiplier | distance (m) | yield | label  | obstructed |
| --- | --------- | ----- | ------ | --- | --------- | ---------------- | ------------ | ----- | ------ | ---------- |
| 0   | iron      | 0     | 0      | -   | pure      | 2                | 0            | 2     | Pure   | false      |
| 1   | iron      | 3000  | 4000   | -   | normal    | 1                | 50           | 1     | Normal | true       |
| 2   | iron      | -6000 | 8000   | -   | impure    | -                | 100          | 0.5   | Impure | false      |
| 3   | copper    | 0     | 5000   | -   | RP_Pure   | -                | 50           | 2     | Pure   | false      |
| 4   | copper    | 0     | -10000 | -   | RP_Inpure | -                | 100          | 0.5   | Impure | false      |
| 5   | copper    | 9000  | 12000  | 250 | -         | 1                | 150          | 1     | Normal | false      |
| 6   | copper    | 9000  | 12000  | 500 | -         | 2                | 150          | 2     | Pure   | true       |
| 7   | gaspillar | 0     | 0      | -   | -         | 1                | 0            | 1     | Normal | false      |
| 8   | gaspillar | 6000  | 8000   | -   | RP_Pure   | -                | 100          | 2     | Pure   | false      |
| 9   | caterium  | 0     | 0      | -   | RP_Pure   | -                | 0            | 2     | Pure   | false      |

The fixture covers explicit multipliers, token-only fallback, z in the
inspection key, obstructed nodes, negative-weight threats, equal-contribution
tie-breaks by distance and by `localeCompare` id order, nodes exactly on the
sigma boundary, and an unlisted resource (`caterium`) that is never weighted.

## Invariants

- `purityMultiplierMapping`: `parsePurityMultiplier` returns 2 for
  pure tokens, 0.5 for impure tokens (both `RP_Impure` and `RP_Inpure`
  spellings, any case, and lowercase-only forms), and 1 otherwise.
- `effectiveYieldMatchesOverride`: `effectiveNodeYield` returns a finite
  explicit `purityMultiplier` when present and otherwise falls back to the
  purity token mapping, over all 13 x 9 token/override combinations.
- `effectiveYieldNonNegative`: effective yield is never negative; token-only
  yields are exactly 0.5, 1 or 2.
- `effectiveYieldScalesWithPurity`: pure (2) > normal (1) > impure (0.5).
- `purityLabelMapping`: `purityLabel` matches the expected table for every
  token/override combination: `0`, `0.5`, `0.79` -> Impure; `0.8`, `1`,
  `1.5` -> Normal; `1.51`, `2` -> Pure; token-only nodes follow their token.
- `purityLabelIsKnown`: the label is always one of `Pure`, `Normal`, `Impure`.
- `zeroWeightsDroppedAndNonZeroPreserved`: `nonZeroWeights` returns exactly the
  non-zero keys of the weight map, preserves every non-zero value (including
  negative threat weights), and every returned value is non-zero.
- `objectiveTruthTable`: `hasOptimizationObjective` is true iff at least one
  weight is non-zero, for the state weights and for their filtered form, plus
  fixed all-zero, negative-only, positive-only and single-resource cases.
- `fixtureDistancesMatchGeometry`: `distanceMeters` and `nodeInspectionKey`
  match the known keys and 0/50/100/150 m distances of the fixture.
- `nearbyRowsStayWithinRadiusAndWeights`: every returned row has
  `0 <= distance <= sigma`, belongs to a resource with non-zero weight, and
  has `resourceId === id`.
- `nearbyRowsMatchFixture`: every returned row matches a fixture node on key,
  id, `resourceMeta` name/color/category, `purityLabel`, `effectiveNodeYield`,
  `contribution === weight * yield`, obstructed flag and expected distance.
- `nearbyRowsSortedCompleteAndTopLimited`: the row count equals
  `min(limit, qualified node count)`; rows are sorted by contribution
  descending, distance ascending, id ascending; keys are unique; every
  qualifying fixture node is either in the result or ranks after the last
  returned row, which catches dropped rows and wrong truncation for every
  weight/sigma/limit combination.
- `nearbyGuardsHold`: negative sigma, zero limit, non-array nodes and empty
  weights return no rows, and an infinite limit returns every qualifying node
  within 100 m.

## What the model does not cover

- **No frontend weight normalization to sum 1.** `src/mapContracts.js` has no
  weight normalizer. Its weight helpers are `nonZeroWeights` (drop entries
  equal to 0) and `hasOptimizationObjective` (true when a non-zero entry
  exists). Negative weights are intentional for threat resources, so
  `nonZeroWeights` is neither non-negative nor sum-to-1, and the model does not
  assert that. Sum-to-1 normalization is backend-only: `src/optimizer.rs`
  divides positive Cobb-Douglas weights by their positive sum (`norm`), outside
  the JS module.
- **Fractional literal bounds.** TLA-ts 0.0.22 cannot list fractional numeric
  literals in a parameter type union (`0.5 isn't finite`). Weight state is
  therefore `-1 | 0 | 1` and sigma is integral; fractional weight values from
  the UI sliders are not enumerated. Yield values 0.5, 1 and 2 multiply the
  weight, and the unit suite covers the fixed test cases.
- **Out-of-schema inputs.** The bounds match payloads the app can actually
  receive: `/api/nodes` always serializes `purityMultiplier` as 0.5, 1 or 2
  (`src/server.rs`, `node_response`), and UI weights are finite numbers.
  Inputs such as `null`/`NaN`/string weights, `purityMultiplier: null` (which
  `Number(null)` would coerce to 0), negative or greater-than-2 explicit
  multipliers, non-finite sigma/limit, and fractional values are outside the
  bounds and are not treated as requirements.
- **Fixed query geometry.** `selectedResult` is fixed at the origin and the
  node list is a fixed 10-node fixture; the model varies weights, sigma and
  limit rather than arbitrary coordinates or arbitrary node sets.
- **TLC arithmetic.** Distances in the fixture are exact integers; square
  roots of non-square distances are not compared.

## Result

No invariant is violated within the bounds above; no genuine defect was found
in the modeled `src/mapContracts.js` contracts, so no production code or
regression test was changed. Invariants were sanity-checked by mutating the
expected label and expected row count in a scratch copy; both mutations failed
the run (`purityLabelMapping` and
`nearbyRowsSortedCompleteAndTopLimited`) as expected.
