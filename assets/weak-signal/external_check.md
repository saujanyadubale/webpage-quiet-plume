# External weak-plume check: eligibility result

The currently screened public cohort supplies **no qualifying geographically independent weak-plume comparison against the pretrained MARS checkpoint**. Detection performance is **undefined**, not zero and not perfect. No independent operational superiority claim is supported.

The metadata screen began with publisher test scenes in MethaneSET's EMIT collection, pinned to c9ba9f09a349d7d61cf5c4f765a22830d30402b4. “Weak” follows the publisher's IMEO estimated emission flux, 0 < flux < 1,000 kg/h. Low flux is not equivalent to a calibrated weak column enhancement.

After excluding the historical project exposure envelopes and the new benchmark negative cohort, only two candidate acquisitions remain. Both cover the same region of Iran and overlap known MARS checkpoint training footprints within the conservative 50 km rule. One acquisition itself appears in the original MARS training set. They are excluded from an independent comparison, even though the supplementary dataset calls them test scenes. Different datasets' split names do not establish training independence.

Training metadata resolved 2,248 of the original 2,250 acquisitions. Two missing footprints remain a conservative additional exclusion condition. The known overlap of both surviving candidates already rules them out regardless of those missing records. The full audit is `data/external_mars_candidate_screen.json`.

| Item | Result |
|---|---:|
| Original MARS training acquisitions screened | 2,250 |
| Resolved training footprints | 2,248 |
| Project-unseen weak-plume candidate acquisitions | 2 |
| Candidates excluded for known training geography | 2 |
| Eligible independent real-plume acquisitions | 0 |
| Detection probability / model comparison | Undefined (no eligible sample) |

The pretrained UNEP MARS model remains an outside reference. Archived v0.2–v0.11 results remain accessible and explicitly historical. The optional frozen neural adapter is implemented, but changing its retrieval channel is a distribution shift; a physical/scale compatibility check and eligible real-plume cohort must precede claims about improved MARS performance.

The next external result needs new geographic regions beyond both the project exposure ledger and the pretrained model's training footprint, with native QA, known band responses, expert plume masks, and a separately registered false-alarm comparison. It must not be manufactured by recycling exposed scenes or relaxing the geographic rule after seeing outcomes.

Source: https://huggingface.co/datasets/tacofoundation/methaneset/blob/c9ba9f09a349d7d61cf5c4f765a22830d30402b4/methaneset-emit/README.md and UNEP MARS training CSV at revision 74b3d3132d135fee1761df1dadb7d662a4b5245b.
