# Registered weak-signal benchmark

**Main finding:** the development-selected clustered MF lowers test D50, but raises held-out null alerts from 183 to 236 on the same 151,745 pixels. No equal-false-alarm improvement is established. Full interpretation: `docs/FINAL_FINDINGS_v0.3.md`.

Strengths are uncalibrated absorption-table coordinates. Curves describe conditional injections into publisher-labelled negative scenes; they do not establish physical ppm·m limits or operational superiority.

Development-selected method: **D_cluster_MF** (eligible_development_choice).

## Development

| Method | D50 | D90 | Failed trials | Zero-dose event rate |
|---|---:|---:|---:|---:|
| MF | 7272.7 | 14933.3 | 10 | 0.000 |
| MAG1C_sparse | 12800.0 | >16000.0 | 10 | 0.000 |
| MAG1C_no_sparsity | >16000.0 | >16000.0 | 10 | 0.000 |
| DiffMF_order1 | 3294.1 | 9066.7 | 10 | 0.000 |
| DiffMF_order2 | 6444.4 | 14577.8 | 10 | 0.000 |
| Broad_MF_conditional | 5142.9 | >16000.0 | 10 | 0.000 |
| Combo_MF_conditional | 5882.4 | >16000.0 | 10 | 0.000 |
| A_background_exclusion | 12666.7 | >16000.0 | 10 | 0.000 |
| B_strict_support | >16000.0 | >16000.0 | 10 | 0.000 |
| B_observed_support | >16000.0 | >16000.0 | 10 | 0.000 |
| Plain_smoothing | >16000.0 | >16000.0 | 10 | 0.000 |
| A_plus_B | >16000.0 | >16000.0 | 10 | 0.000 |
| C_two_band_agreement | 11692.3 | >16000.0 | 10 | 0.000 |
| D_cluster_MF | 7428.6 | 15015.4 | 10 | 0.000 |
| D_cluster_MAG1C | >16000.0 | >16000.0 | 10 | 0.000 |

## Test

| Method | D50 | D90 | Failed trials | Zero-dose event rate |
|---|---:|---:|---:|---:|
| MF | 7692.3 | >16000.0 | 30 | 0.028 |
| MAG1C_sparse | 13538.5 | >16000.0 | 30 | 0.000 |
| MAG1C_no_sparsity | >16000.0 | >16000.0 | 30 | 0.028 |
| DiffMF_order1 | 2000.0 | 11200.0 | 30 | 0.194 |
| DiffMF_order2 | 3714.3 | 15314.3 | 30 | 0.139 |
| Broad_MF_conditional | 4800.0 | 14400.0 | 30 | 0.028 |
| Combo_MF_conditional | 4571.4 | 14400.0 | 30 | 0.056 |
| A_background_exclusion | 12800.0 | >16000.0 | 30 | 0.000 |
| B_strict_support | >16000.0 | >16000.0 | 30 | 0.000 |
| B_observed_support | >16000.0 | >16000.0 | 30 | 0.000 |
| Plain_smoothing | >16000.0 | >16000.0 | 30 | 0.000 |
| A_plus_B | >16000.0 | >16000.0 | 30 | 0.000 |
| C_two_band_agreement | >16000.0 | >16000.0 | 30 | 0.000 |
| D_cluster_MF | 6352.9 | 15400.0 | 30 | 0.028 |
| D_cluster_MAG1C | >16000.0 | >16000.0 | 30 | 0.028 |

## Limits

Small numbers of independent geographic groups limit uncertainty estimates. Per-surface cells with one group have no confidence interval. Censored detection limits remain bounds. Coverage and null exceedances must be read alongside detection probability. The LUT does not cover wavelengths below approximately 1.4 µm; the wide-window and Combo-MF comparators assume zero incremental absorption there. No radiative-transfer or physical-unit validation is implied.
