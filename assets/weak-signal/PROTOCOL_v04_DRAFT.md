# The Quiet Plume v0.4 — control false alarms on new places

Status: proposed study, not frozen; no v0.4 performance results exist.

## Single question and success criterion

Can scene-adaptive background calibration and mineral nuisance suppression detect weaker methane-like signals at the same false-alarm rate on previously unseen geographic groups?

v0.3 found roughly 17% lower interpolated D50 but 29% more null exceedances. Sensitivity alone is not the bottleneck demonstrated by that study: false-alarm calibration did not transfer to new terrain. Mineral interference is a plausible mechanism, not a diagnosis established for each v0.3 alert.

The primary operating budget proposed here is 1 false threshold exceedance per 10,000 valid negative pixels (1e-4). A result is successful only with a lower detection limit, no higher independently measured new-place false-alarm rate than conventional MF, and comparable usable coverage. Report paired geographic uncertainty; if uncertainty cannot establish the comparison, call it inconclusive. Do not equate a nominal calibration target with an achieved test rate.

## Priority experiments

Run conventional column MF and surface-clustered MF with each of:

1. Unchanged v0.3-style externally calibrated thresholds (baseline).
2. Scene-adaptive robust thresholds (CFAR-inspired).
3. Soft mineral nuisance correction with external thresholds.
4. Mineral nuisance correction plus scene-adaptive thresholds.

Keep sparse/non-sparse MAG1C and DiffMF as named reference algorithms; choose any additional primary comparison on development data before freezing. Use identical placements, validity policy, shapes and injected strengths. Refit all background, clustering, nuisance estimation and adaptation steps after each injection. An injection cannot be tested against a pristine scene's cached threshold.

### A. Scene-adaptive thresholds — highest priority

Partition native images into fixed spatial blocks. For each tested block, estimate location and spread from valid reference pixels outside that block plus a guard region. Use median and normal-consistent MAD; test a fixed upper-tail exclusion rule. Select block size, guard radius, trimming, minimum reference count and threshold multiplier on development geography, then calibrate the chosen multiplier on separate negative groups. Freeze the entire adaptation rule before test inference.

The prototype `adaptive.py` requires an explicit reference mask and returns failure for insufficient or zero-spread references. Such failures count as noncoverage. It does not infer a 1e-4 tail from a Gaussian assumption. Reference contamination beyond a guard remains possible; test broad and strong plumes, mixture backgrounds, bright edges and scene-wide shifts. Compare trimmed versus untrimmed adaptation as an ablation.

A scene-wide 99.99th percentile is a diagnostic control, not evidence of CFAR: when estimated and evaluated on the same pixels it constrains alert counts mechanically and can suppress large plumes. Guard cells reduce signal leakage into background estimation, as in radar CFAR, but radar noise assumptions do not establish EMIT false-alarm guarantees.

### B. Mineral nuisance correction

Obtain candidate carbonate/clay signatures from independently selected background pixels or official EMIT mineral products. Record sources, masks, band response integration, radiance conversion, normalization and excluded wavelengths. Never derive a nuisance basis from injected targets or final-test plume labels. Scene-derived bases must use the same guarded reference rule; library/mineral-map selections must be outcome-independent.

The first soft prototype replaces covariance C with C + lambda N N^T, where columns of N are nuisance directions in the same radiance units as the methane target. This reduces weight along those directions without a binary two-band veto. Fix normalization before selecting lambda. Report target/nuisance overlap, retained information, zero-dose bias, covariance conditioning and usable coverage. If a mineral direction overlaps methane, suppression can discard methane evidence too. This is a known statistical approach, not a claim of a novel algorithm.

`adaptive.py` implements only these algebraic primitives. Tests establish guard exclusion, affine score scaling, target normalization and confuser response; they are not satellite detection results. Mineral ingestion, full-scene runner and ROC generation remain to be implemented and validated against the registered pipeline.

## Data partition and freeze

All v0.3 scenes, including its former test set, are development-only now. Exclude all previously exposed geographic groups and their footprints from the new final test. Proposed recruitment target: at least 30 fresh geographic groups, stratified across desert, vegetation, urban, water-edge and mineral-rich terrain; at least 10 groups each for development, negative calibration and final test. Fix exact geography boundaries, separation buffers, temporal overlaps, negative-review criteria, plume labels and group allocation in a versioned manifest before any final inference. Additional acquisitions of the same place stay in the same group.

For the proposed 1e-4 primary budget, target at least 1,000,000 scored negative pixels across the final groups and report spatial dependence; raw pixel count is not an independent sample count. If this recruitment or trustworthy negative labels are unavailable, revise the draft before freezing, rather than silently relaxing requirements after test results.

Freeze acquisition hashes, QA masks, group manifests, placements, shapes, seed, strengths, trial counts, complete methods, calibration mapping, code digest and analysis scripts. Start from v0.3's conditional-injection definitions, documenting every change. An untouched acquisition manifest is not yet available; this document is not a completed registration.

## Evaluation and honest comparisons

Choose complete operating points on negative-calibration geography only. Proposed descriptive operating grid: 1e-5, 3e-5, 1e-4, 3e-4 and 1e-3 pixel exceedance budgets. Plot detection probability against **actual measured** null exceedance, with geographic uncertainty, rather than D50 alone. Test-set ROC traces are descriptive; do not select a final threshold from those traces.

At the fixed primary point, report detection versus strength, D50/D90 (censored if unreached), pixel exceedance, negative-scene alert probability, connected-alert counts, noncoverage and method failures. Use predeclared connected-component connectivity, minimum area and spatial scoring criteria for any plume-level conclusion. Stratify by terrain and shape; retain failed placements in the denominator. Preserve the same valid-pixel denominator across method comparisons and separately expose rejected/unscorable pixels.

Select the final method on development data only. Freeze all algorithm settings, the adaptation rule and the externally calibrated multiplier. Run the new final geography once. Recomputing a frozen adaptive rule on a new scene is allowed; adjusting that rule after seeing final labels, null counts or curves is not. If the actual false-alarm budget is exceeded, report failure. Do not lower test thresholds or equalize test alert counts after the fact to manufacture a winning headline.

## Later proposals

Each of the first three now has experimental code and synthetic behaviour tests in `experimental-v04/research/v04/`. The tests check that each safeguard does what it says on constructed data. They are not satellite results, and none of these methods has been run on EMIT radiance.

### C. Terrain-specific thresholds (`terrain_thresholds.py`)

- Calibrate one threshold per WorldCover or mineral class, on negative-calibration geography only.
- A class gets its own threshold only if it has (a) at least `min_groups` independent geographic groups and (b) enough pixels to place at least 10 calibration pixels above the threshold. At 1e-4, (b) means at least 100,000 pixels.
- Any class failing either rule, and any class unseen in calibration, uses the pooled threshold. That fallback is fixed before testing.
- Report measured exceedance per class and per group (median and maximum across groups), not pixels alone.
- On synthetic data the test shows the failure this fixes: a bright class making up 15% of pixels exceeds a single pooled 1e-4 threshold at more than 4e-4, and stays below 2e-4 with its own threshold.

### D. Repeat-date backgrounds (`repeat_background.py`)

- Every reference date must pass all checks, or it is dropped:
  - phase-correlation co-registration with an unambiguous peak and no residual shift;
  - solar and view zenith within 10°;
  - water band depth at about 1135 nm within 0.05.
- Reference pixels above the score threshold are left out of the per-pixel median background.
- Pixels enhanced on at least half of the usable reference dates are flagged as possible persistent sources. They are excluded, never subtracted and never used as negatives.
- Pixels with fewer than two clean references are noncoverage.
- The score is a matched filter on target-minus-background residuals.
- On synthetic data with mineral patches overlapping the methane bands, the patches rival a planted plume under a single scene-mean background, and fall to the noise floor with the repeat-date background.
- Open questions: real EMIT revisit frequency, sub-pixel resampling, and changes in surface moisture between dates.

### E. Learned alert rejecter (`alert_rejecter.py`)

- Connected alerts are described by five readable features: log area, peak and mean score relative to threshold, compactness, and an optional nuisance (mineral) index.
- The classifier is L2-regularised logistic regression in NumPy.
- Training refuses any geographic group shared with evaluation. `training_overlap` lists evaluation scenes used to train an external model such as MARS, and that list must be empty.
- The rejecter is compared with two simpler rules at the same retained fraction of real alerts: a minimum area and a raised score threshold. It is kept only if it removes more false alerts than both on frozen calibration-chosen cuts.
- A second synthetic test confirms that with uninformative features it removes no more false alerts than chance.
- Labels for real alerts need independent plume evidence; injected plumes are a stand-in, not the same population.

### Geospatial priors

Unchanged: require calibrated spectral likelihood evidence; include spectral-only and shuffled-prior controls. Inventories alone cannot establish methane.

These are proposals, not measured improvements. Independent real-plume validation and physical ppm·m calibration remain separate requirements. Lab units cannot be relabelled as real concentrations.

## Prior work and source grounding

- MathWorks, *Constant False Alarm Rate (CFAR) Detection*: training/guard cells, threshold factors and assumptions. https://www.mathworks.com/help/phased/ug/constant-false-alarm-rate-cfar-detection.html
- Bue et al. (2026), *Suppressing false enhancements in spectroscopic greenhouse gas retrievals with the differential matched filter*. Surface confusers and an established alternative baseline; this does not prove that our particular alerts are minerals. https://doi.org/10.5194/amt-19-8055-2026

No claim of novelty or performance is made for this draft. The contribution sought is a reproducible, geographically independent test of calibration transfer and weak-signal preservation.
