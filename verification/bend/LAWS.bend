# Laws of the finite Pareto reference model.
#
# The laws are stated over one closed fixture so every claim is decidable by
# evaluation. The Rust proptest suite in src/pareto.rs covers the same laws
# for arbitrary finite inputs; this file keeps the Bend model small enough to
# check with the BendTT kernel.

import Base
import ./main.bend as Pareto

# The model returns exactly the non-dominated fixture candidates, in input
# order.
law front_exact:
  {Pareto.front(Pareto.fixture()) == Pareto.expected_front() : List<&2, Pareto.Obj>}

# Dominance is irreflexive.
law dominates_irreflexive:
  {Pareto.dominates(Pareto.Obj{3n, 2n}, Pareto.Obj{3n, 2n}) == False{} : Bool}

# Dominance is transitive on a representative chain.
law dominates_transitive:
  {Bool.and(Pareto.dominates(Pareto.Obj{4n, 4n}, Pareto.Obj{3n, 3n}), Pareto.dominates(Pareto.Obj{3n, 3n}, Pareto.Obj{2n, 2n})) == Pareto.dominates(Pareto.Obj{4n, 4n}, Pareto.Obj{2n, 2n}) : Bool}

# No member of the front dominates another member.
law front_antichain:
  {Pareto.antichain(Pareto.front(Pareto.fixture())) == True{} : Bool}

# The front is sorted by the primary objective, descending.
law front_sorted:
  {Pareto.sorted_desc(Pareto.front(Pareto.fixture())) == True{} : Bool}

# Conservation: every input candidate is in the front or dominated by it.
law front_conserves:
  {Pareto.all_covered(Pareto.fixture(), Pareto.front(Pareto.fixture())) == True{} : Bool}

# The front is deterministic.
law front_deterministic:
  {Pareto.front(Pareto.fixture()) == Pareto.front(Pareto.fixture()) : List<&2, Pareto.Obj>}

# The fixture's front has three candidates.
law front_length:
  {List.length(&2, Pareto.Obj, Pareto.front(Pareto.fixture())) == 3n : Nat}
