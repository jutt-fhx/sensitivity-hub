# Test logs

All runs used the stand-in hidane 0.7.0, NOT the official Firestore emulator. The raw logs are in `raw/`.

## Full-suite runs (20 logs)

| Log | Tests | Passed | Failed | What it is |
| --- | --- | --- | --- | --- |
| base.log | 249 | 249 | 0 | 4.3 tests, 4.3 rules (calibration) |
| after1.log | 263 | 251 | 12 | 4.3 tests plus H1/H2, first 4.4 rules |
| after2.log | 302 | 301 | 1 | First updated 4.4 tests |
| run1.log | 302 | 301 | 1 | 4.4 suite, before the harness fix |
| run2.log | 302 | 301 | 1 | Repeat, before the harness fix |
| run3.log | - | - | - | INCOMPLETE: cut off by the command time limit |
| run4.log | 302 | 301 | 1 | Repeat, before the harness fix |
| run5.log | 302 | 1 | 301 | Broken first attempt at the harness fix (cleanup() closed the test environment) |
| run6.log | 302 | 302 | 0 | 4.4 suite after the harness fix |
| run7.log | 302 | 302 | 0 | Repeat |
| run8.log | 302 | 302 | 0 | Repeat |
| final.log | 302 | 302 | 0 | 4.4 final run |
| old.log | 302 | 255 | 47 | 4.4 suite on 4.3 rules |
| diag.log | 302 | 302 | 0 | Diagnostic COPY with one test replaced by probes (last of three such runs; earlier two were overwritten) |
| corr-full-on-4.4.log | 343 | 330 | 13 | Corrected suite on the uncorrected 4.4 rules |
| corr-full1.log | 343 | 343 | 0 | Corrected suite on corrected rules |
| corr-full2.log | 343 | 343 | 0 | Repeat |
| verify-full-1.log | 361 | 361 | 0 | Verification-preparation suite (361), corrected rules |
| verify-full-2.log | 361 | 361 | 0 | Repeat |
| verify-on-uncorrected-rules.log | 361 | 346 | 15 | Same suite on the uncorrected 4.4 rules |

Build: `verify-build`.

Partial runs: `h12-before`, `h12-after`, `h12-old-final`, `sub`, `corr-before`, `corr-after`. Build: `corr-build`.

The `.txt` files beside this index are trimmed summaries from the first 4.4 checkpoint.
