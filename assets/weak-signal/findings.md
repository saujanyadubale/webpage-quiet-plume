# v0.3: sensitivity improved, false-alarm control did not transfer

The complete registered study ran **15 pipelines, 20 original EMIT scenes, 15 geographic groups and 10,800 development/test trial rows**. Six test scenes in five geographic groups were opened only after the development selection and code/threshold seal were committed. Every test method has 360 planned trials; failures remain in the denominator.

The development-frozen choice was **surface-clustered MF**, an established background technique. On the untouched test, its interpolated D50 was **6,353 table coordinates**, versus **7,692** for ordinary MF: about 17% lower. However, its null exceedances rose from **183 to 236 on the same 151,745 pixels**: about 29% more. This does **not** establish better detection at the same false-alarm rate.

| Frozen pipeline | Test D50, table coordinates | Test D90 | Null exceedances | Scored pixels | Observed pixel exceedance |
|---|---:|---:|---:|---:|---:|
| MF | 7,692 | >16,000 | 183 | 151,745 | 1.21×10⁻³ |
| Surface-clustered MF, development choice | 6,353 | 15,400 | 236 | 151,745 | 1.56×10⁻³ |
| MAG1C, sparsity on | 13,538 | >16,000 | 25 | 151,745 | 1.65×10⁻⁴ |
| DiffMF, first derivative | 2,000 | 11,200 | 1,702 | 151,745 | 1.12×10⁻² |

All thresholds were fixed using a nominal calibration pixel budget of 1×10⁻⁴. The selected method's test exceedance rate is about 15.6 times that budget. Faster detection alone is therefore insufficient. We did not recalibrate thresholds on the test or choose a replacement method after inspecting these outcomes.

D50/D90 values are within-grid interpolations, not measured physical ppm·m limits. The selected method's D90 has no finite bootstrap interval because 26.6% of geographic bootstrap samples never reach 90% within the tested grid. MF's D90 is censored. A separate, explicitly post-hoc paired bootstrap gives a selected-minus-MF D50 difference of −1,339 coordinates (95% group-bootstrap interval approximately −3,827 to −533); it does not repair the unequal false-alert rates or establish operational superiority.

## What failed and what was learned

- **Calibration transfer is the main failure.** Thresholds that met the calibration sample budget did not preserve it across held-out geography/surfaces. Terrain-specific null-rate figures show where the transfer breaks; they do not prove a specific mineral mechanism.
- **Spatial evidence has a coverage/sensitivity cost.** Strict kernels score only 5.8% of the test base domain. The observed-support variant raises coverage to 88.7%, but still does not reach D50 within the tested dose grid. Zero null alerts do not by themselves imply a useful detector.
- **Two-band agreement is too restrictive in this configuration.** It does not reach D50 by 16,000 coordinates. Agreement with a weak second band can reject the weak signal as well as artifacts.
- **Response preservation is not detection performance.** The reproduced v0.5 nonsparse MAG1C retention result does not translate into the lowest fixed-threshold detection limit in the new benchmark.
- **Missing observations remain a real cost.** Four planned metadata placements fail across development/test; test failures remain 30 trial rows per method before additional structural misses. Separate figures distinguish unobservable slots, insufficient scored cores and below-threshold outputs.

See `results/benchmark/REPORT.md`, `FAILURES.md`, `detection_limits.csv`, `paired_selected_vs_MF.json` and the per-trial ledgers. The post-hoc audit reads saved outputs only and never reruns or changes the detector.

## What is and is not complete

The conditional benchmark, development freeze, single held-out test, failure audit and result exports are complete. Physical calibration is unresolved. The external real-plume audit has **zero eligible independent scenes** for comparison with the pretrained MARS reference; the performance comparison is undefined, not a validation success. No novel-detector or operational superiority claim is supported.

The next registered question should target **false-alarm calibration transfer while preserving weak-signal response**, using new geographic groups. Strong-band uncertainty normalization, robust surface-conditioned null calibration and radiative-transfer/physical-unit validation are candidates to specify before a new study. The v0.3 scenes are now exposed and cannot become an untouched test again.
