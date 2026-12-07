# Pareto core, Bend reference model

This directory mirrors the pure Pareto core in `src/pareto.rs` as a small
Bend 2 model. It exists to keep the dominance and front-selection rules
specified twice: once as executable Rust and once as a proof-checked model.

## Files

- `main.bend` — `Obj`, `dominates`, the incremental `front` builder, and the
  fixture used by the laws.
- `LAWS.bend` — dominance, conservation, determinism, sortedness and
  anti-chain laws over the fixture.
- `PROOF.bend` — one proof per law. Every law is a closed computation, so
  reflexivity after normalization discharges it.

The model is intentionally finite. The general properties (arbitrary
objective vectors, arbitrary candidate sets) are checked by the proptest
suite in `src/pareto.rs`; the Bend laws use a fixed five-candidate fixture so
the proof terms stay small and the BendTT kernel can check them.

## Run

Requires [Bend 2](https://github.com/bendlang/bend). From this directory:

```sh
bend PROOF.bend --verdict
```

`--verdict` runs the normal Bend 2 checker and then rechecks every definition
with the BendTT kernel. Success prints:

```text
ALL PROOFS CHECK
```

Without Lean 4.34.0 installed, `--verdict` stops at the kernel build step.
`bend PROOF.bend` still checks the model and the proofs with the Bend 2
checker.

Bend 2's relative imports do not resolve on native Windows (the compiler
treats the absolute path as a module name), so run this from macOS, Linux or
WSL. The same model can be checked as a single concatenated file on Windows;
no repository files are generated for that.

## Fixture

The candidates are `(primary, secondary)` scores:

```text
(4,1)  (3,3)  (2,4)  (1,1)  (3,2)
```

`(1,1)` is dominated by `(4,1)`, and `(3,2)` is dominated by `(3,3)`. The
front is therefore `(4,1)`, `(3,3)`, `(2,4)`, in input order. The laws check
that:

- `dominance` is irreflexive and transitive;
- the front is an anti-chain and is sorted by the primary objective;
- every candidate is either in the front or dominated by a front member;
- the result is deterministic and has the expected length.
