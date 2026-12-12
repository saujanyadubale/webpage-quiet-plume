# Failure audit of the frozen result

This is post-hoc descriptive analysis. No detector, threshold, cohort or selection rule changed after the test.

## Spatial support loss

Strict convolution requires every pixel in the 37x37 kernel footprint to be scored. QA holes therefore remove many output centres. Observed-support convolution relaxes the footprint rule but has a separately calibrated maximum-bank threshold; its score distribution and coverage must both be assessed.

![Spatial support loss](figures/held_out_coverage_and_null_terrain.png)

## False-alert terrain and transfer

The same global null threshold is applied to new surface/geographic groups. Surface-dependent background tails can violate the nominal pooled calibration rate. A terrain association diagnoses transfer failure; it is not proof of a particular mineral absorption mechanism.

![False-alert terrain and transfer](figures/held_out_coverage_and_null_terrain.png)

## Misses and censoring

Missing registered peaks, unobservable shapes, unsupported method outputs and below-threshold cores all retain trial denominators. An above-grid D90 is a bound, not a finite estimated detection limit. The detection curves show whether misses persist at the maximum tested perturbation.

![Misses and censoring](figures/test_surface_curves.png)

## Footprint-size false events

Larger or elongated event cores offer more chances for accidental threshold exceedances. Zero-dose trials with identical planned footprints quantify that effect without claiming those alerts are methane.

![Footprint-size false events](figures/zero_dose_shape_events.png)

## Score scaling

Raw amplitudes, two-band standardized agreement and spatial kernel responses use different scales. Each complete pipeline has its own saved threshold. Comparing raw brightness or using one threshold across methods would be invalid.

![Score scaling](figures/test_detection_curves.png)

## Miss categories at the maximum tested perturbation

Planned metadata failures, fewer than three scored core pixels, and scores below the fixed threshold are counted separately. The categories retain all 36 planned trials per method at the maximum dose.

![Miss categories](figures/maximum_strength_miss_reasons.png)
