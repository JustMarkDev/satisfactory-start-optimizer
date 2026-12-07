# Pure Pareto reference model for the Rust optimizer core.
#
# Objectives are maximized. `dominates` is the strict Pareto relation and
# `front` keeps exactly the non-dominated candidates, preserving input order.
# This file is a finite reference model: the laws in LAWS.bend check concrete
# fixtures so `bend PROOF.bend --verdict` can discharge them by evaluation.

import Base

type Obj is Data:
  Obj{x: Nat, y: Nat}

def dominates(a: Obj, b: Obj) -> Bool:
  match a b:
    case Obj{+ax, +ay} Obj{+bx, +by}:
      Bool.and(
        Nat.is_ge(ax, bx),
        Bool.and(
          Nat.is_ge(ay, by),
          Bool.or(Nat.is_gt(ax, bx), Nat.is_gt(ay, by)),
        ),
      )

def same(a: Obj, b: Obj) -> Bool:
  match a b:
    case Obj{ax, ay} Obj{bx, by}:
      Bool.and(Nat.is_eq(ax, bx), Nat.is_eq(ay, by))

def member(+x: Obj, xs: List<&2, Obj>) -> Bool:
  match xs:
    case Nil{}:
      False{}
    case y <> t:
      Bool.or(same(x, y), member(x, t))

# True when x dominates at least one candidate in xs.
def dominates_some(+x: Obj, xs: List<&2, Obj>) -> Bool:
  match xs:
    case Nil{}:
      False{}
    case y <> t:
      Bool.or(dominates(x, y), dominates_some(x, t))

# True when at least one candidate in xs dominates x.
def dominated_by_some(+x: Obj, xs: List<&2, Obj>) -> Bool:
  match xs:
    case Nil{}:
      False{}
    case y <> t:
      Bool.or(dominates(y, x), dominated_by_some(x, t))

# Remove every candidate that x dominates.
def drop_dominated(+x: Obj, xs: List<&2, Obj>) -> List<&2, Obj>:
  match xs:
    case Nil{}:
      Nil{}
    case +y <> t:
      +rest = drop_dominated(x, t)
      Bool.pick(List<&2, Obj>, dominates(x, y), rest, y <> rest)

# Add x to an existing Pareto front unless a front member dominates it.
def insert(+x: Obj, +ys: List<&2, Obj>) -> List<&2, Obj>:
  Bool.pick(
    List<&2, Obj>,
    dominated_by_some(x, ys),
    ys,
    x <> drop_dominated(x, ys),
  )

def front(xs: List<&2, Obj>) -> List<&2, Obj>:
  match xs:
    case Nil{}:
      Nil{}
    case x <> t:
      insert(x, front(t))

def head_ge(a: Obj, b: Obj) -> Bool:
  match a b:
    case Obj{ax, _} Obj{bx, _}:
      Nat.is_ge(ax, bx)

def sorted_desc(xs: List<&2, Obj>) -> Bool:
  match xs:
    case Nil{}:
      True{}
    case x <> rest:
      match rest:
        case Nil{}:
          True{}
        case y <> t:
          Bool.and(head_ge(x, y), sorted_desc(t))

def antichain(xs: List<&2, Obj>) -> Bool:
  match xs:
    case Nil{}:
      True{}
    case +x <> +t:
      Bool.and(
        Bool.not(dominates_some(x, t)),
        Bool.and(Bool.not(dominated_by_some(x, t)), antichain(t)),
      )

def covered(+x: Obj, +front: List<&2, Obj>) -> Bool:
  Bool.or(member(x, front), dominated_by_some(x, front))

def all_covered(xs: List<&2, Obj>, +front: List<&2, Obj>) -> Bool:
  match xs:
    case Nil{}:
      True{}
    case +x <> t:
      Bool.and(covered(x, front), all_covered(t, front))

def fixture() -> List<&2, Obj>:
  [Obj{4n, 1n}, Obj{3n, 3n}, Obj{2n, 4n}, Obj{1n, 1n}, Obj{3n, 2n}]

def expected_front() -> List<&2, Obj>:
  [Obj{4n, 1n}, Obj{3n, 3n}, Obj{2n, 4n}]

def main() -> Bool:
  antichain(front(fixture()))
