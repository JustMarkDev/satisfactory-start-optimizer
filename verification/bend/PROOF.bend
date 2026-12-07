# Proofs for LAWS.bend.
#
# Every law is a closed computation over the fixture, so reflexivity after
# normalization discharges it. Run from this directory:
#
#   bend PROOF.bend --verdict
#
# The BendTT kernel rechecks every definition; a successful run prints
# ALL PROOFS CHECK.

import Base
import ./LAWS.bend as Laws

def Laws.front_exact():
  {==}

def Laws.dominates_irreflexive():
  {==}

def Laws.dominates_transitive():
  {==}

def Laws.front_antichain():
  {==}

def Laws.front_sorted():
  {==}

def Laws.front_conserves():
  {==}

def Laws.front_deterministic():
  {==}

def Laws.front_length():
  {==}
