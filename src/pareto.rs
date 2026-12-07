//! Pure Pareto dominance core shared by the optimizer's analysis helpers.
//!
//! Every objective is maximized. A candidate dominates another when it is at
//! least as good on every objective and strictly better on at least one. The
//! functions here are deliberately small, allocation-light and deterministic so
//! the same model can be mirrored in `verification/bend/`.

use std::cmp::Ordering;

/// Returns true when `a` dominates `b`.
///
/// Both vectors must describe the same objectives. Non-finite values are not
/// comparable, so any NaN or infinity makes this return false. An empty vector
/// therefore dominates nothing.
#[inline]
pub fn dominates(a: &[f64], b: &[f64]) -> bool {
    if a.len() != b.len() {
        return false;
    }

    let mut strictly_better = false;
    for (&lhs, &rhs) in a.iter().zip(b) {
        if !lhs.is_finite() || !rhs.is_finite() {
            return false;
        }
        match lhs.total_cmp(&rhs) {
            Ordering::Less => return false,
            Ordering::Greater => strictly_better = true,
            Ordering::Equal => {}
        }
    }

    strictly_better
}

/// Returns the indices of the non-dominated candidates, ordered by the first
/// objective descending and then by input order.
///
/// # Panics
///
/// Panics when the candidates do not all have the same number of objectives.
pub fn pareto_front_indices(objectives: &[Vec<f64>]) -> Vec<usize> {
    if objectives.is_empty() {
        return Vec::new();
    }

    let dimensions = objectives[0].len();
    assert!(
        objectives.iter().all(|row| row.len() == dimensions),
        "every Pareto candidate must have the same number of objectives"
    );

    let mut front: Vec<usize> = (0..objectives.len())
        .filter(|&candidate| {
            !objectives.iter().enumerate().any(|(other, row)| {
                other != candidate && dominates(row.as_slice(), objectives[candidate].as_slice())
            })
        })
        .collect();

    front.sort_by(|&a, &b| {
        let primary_a = objectives[a].first().copied().unwrap_or(0.0);
        let primary_b = objectives[b].first().copied().unwrap_or(0.0);
        primary_b.total_cmp(&primary_a).then_with(|| a.cmp(&b))
    });

    front
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    fn finite() -> impl Strategy<Value = f64> {
        -1_000_000.0..1_000_000.0f64
    }

    fn vector() -> impl Strategy<Value = Vec<f64>> {
        prop::collection::vec(finite(), 1..=5)
    }

    fn same_length_pair() -> impl Strategy<Value = (Vec<f64>, Vec<f64>)> {
        (1usize..=5).prop_flat_map(|dimensions| {
            (
                prop::collection::vec(finite(), dimensions),
                prop::collection::vec(finite(), dimensions),
            )
        })
    }

    fn same_length_triple() -> impl Strategy<Value = (Vec<f64>, Vec<f64>, Vec<f64>)> {
        (1usize..=5).prop_flat_map(|dimensions| {
            (
                prop::collection::vec(finite(), dimensions),
                prop::collection::vec(finite(), dimensions),
                prop::collection::vec(finite(), dimensions),
            )
        })
    }

    fn objective_sets() -> impl Strategy<Value = Vec<Vec<f64>>> {
        (1usize..=4).prop_flat_map(|dimensions| {
            prop::collection::vec(prop::collection::vec(finite(), dimensions), 0..=12)
        })
    }

    #[test]
    fn empty_input_has_an_empty_front() {
        assert!(pareto_front_indices(&[]).is_empty());
    }

    #[test]
    fn non_finite_objectives_are_not_comparable() {
        assert!(!dominates(&[f64::NAN], &[1.0]));
        assert!(!dominates(&[1.0], &[f64::NAN]));
        assert!(!dominates(&[f64::INFINITY], &[1.0]));
    }

    proptest! {
        #![proptest_config(ProptestConfig::with_cases(256))]

        #[test]
        fn dominance_is_irreflexive(values in vector()) {
            prop_assert!(!dominates(&values, &values));
        }

        #[test]
        fn dominance_is_asymmetric(
            (a, b) in same_length_pair(),
        ) {
            if dominates(&a, &b) {
                prop_assert!(!dominates(&b, &a));
            }
        }

        #[test]
        fn dominance_is_transitive(
            (a, b, c) in same_length_triple(),
        ) {
            if dominates(&a, &b) && dominates(&b, &c) {
                prop_assert!(dominates(&a, &c));
            }
        }

        #[test]
        fn front_is_a_subset_without_duplicates(rows in objective_sets()) {
            let front = pareto_front_indices(&rows);
            prop_assert!(front.iter().all(|&index| index < rows.len()));

            let mut indices = front.clone();
            indices.sort_unstable();
            indices.dedup();
            prop_assert_eq!(indices.len(), front.len());
        }

        #[test]
        fn front_is_sorted_by_primary_objective(rows in objective_sets()) {
            let front = pareto_front_indices(&rows);
            for pair in front.windows(2) {
                prop_assert!(rows[pair[0]][0] >= rows[pair[1]][0]);
            }
        }

        #[test]
        fn front_is_an_antichain(rows in objective_sets()) {
            let front = pareto_front_indices(&rows);
            for (position, &a) in front.iter().enumerate() {
                for &b in front.iter().skip(position + 1) {
                    prop_assert!(!dominates(&rows[a], &rows[b]));
                    prop_assert!(!dominates(&rows[b], &rows[a]));
                }
            }
        }

        #[test]
        fn front_conserves_every_candidate(rows in objective_sets()) {
            let front = pareto_front_indices(&rows);
            for (index, row) in rows.iter().enumerate() {
                if !front.contains(&index) {
                    prop_assert!(front.iter().any(|&winner| dominates(&rows[winner], row)));
                }
            }
        }

        #[test]
        fn front_is_deterministic(rows in objective_sets()) {
            prop_assert_eq!(pareto_front_indices(&rows), pareto_front_indices(&rows));
        }

        #[test]
        fn front_is_idempotent(rows in objective_sets()) {
            let front = pareto_front_indices(&rows);
            let projected: Vec<Vec<f64>> = front.iter().map(|&index| rows[index].clone()).collect();
            let again = pareto_front_indices(&projected);

            prop_assert_eq!(again.len(), front.len());
            prop_assert_eq!(again, (0..front.len()).collect::<Vec<_>>());
        }
    }
}
