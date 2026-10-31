# Reference validation and usefulness pilot

The unchanged reference CSV passed a new hosted numerical test on **31 October 2026**. A human usefulness test is prepared but has not been performed. No adoption or time-saving claim follows from the automated result.

## What was actually tested

The input is the existing `public/fixtures/online-retail-reference.csv`: the first 5,000 UCI Online Retail workbook data rows converted to CSV. It has no deliberate demonstration defects or appended copies. This is the unchanged reference conversion, not a customer's operational export, a held-out source, or the complete UCI dataset. Workbook dates were serialised to ISO; other source cell strings were retained. The byte hash matches the fixture manifest:

`f9b30a5a3a5c3775237670b24f1838addee52025a55affcb3db1b658f00f91ee`

The source grain is a transaction line. An invoice can contain multiple lines; invoice number alone is not a row key. The numerical test retains every original record and value. It acknowledges natural exact-repeat candidates with an explicit retain-all policy while leaving their business legitimacy unverified. No edit or exclusion is applied.

## Observed result

| Measure                                 |              Verified result |
| --------------------------------------- | ---------------------------: |
| Included / excluded                     |                    5,000 / 0 |
| Calculable coverage                     |               5,000 of 5,000 |
| Reviewed net sales, displayed           |                  £102,189.24 |
| Reviewed net sales, exact               | 102189.23999999999951810 GBP |
| Included signed returns                 |     72; −£1,866.33 displayed |
| Country totals independently reconciled |                            7 |
| Exact-repeat groups / candidate records |                     74 / 153 |
| Missing optional customer IDs           |                        1,205 |
| Zero-price records                      |                           12 |
| Missing required values                 |                            0 |
| Period represented                      |            1–2 December 2010 |

Python's standard-library CSV reader and Decimal arithmetic (precision 120) calculated the reference independently of the application engine. The public application opened the file through its normal file input, required warning review before export, and downloaded a ZIP. A second Python step reconciled the ZIP's overall and country totals, signed returns, unchanged source values, original column order, source-record map, source hash and warning-only change log. All 5,000 records survived unchanged; the log contains 153 duplicate-warning acknowledgements and no value edits or exclusions.

The browser run reported no runtime page errors. Its observed page requests were same-origin static GETs with no request bodies. The hosted reference download was separately checked against the local reference hash. These observations cover this run, not every future browser or network environment.

## Data-quality interpretation

- **153 exact-repeat candidates (3.06% of records):** a meaningful review question. Matching values do not establish duplicate business events. The source owner would need to verify them before a business report claims they are legitimate or removable. Confidence is high in the exact-match observation; legitimacy is unknown.
- **72 signed returns (1.44%):** negative quantities contribute negatively, as required by the defined calculation. They are not automatically deleted.
- **1,205 missing customer IDs (24.10%):** directly observed in the sample despite the catalogue's generic missing-values metadata. They do not block a country-level calculation, but this file would need a different assessment for customer-level analysis.
- **12 zero prices (0.24%):** accepted by the current calculation rules. Their commercial meaning is not verified. Do not describe readiness as validation of source facts.
- **Historical two-day subset:** this exercise has no freshness requirement. It cannot establish current sales, full-period reporting completeness, or the performance of the full 541,909-record dataset.

This upload does not automatically acquire structured source attribution: the exported `source.attribution` is null for a generic upload. The run carries the actual UCI citation, license and selection in ordinary report-context notes, and verifies those notes survive export. The recognised built-in demo has its separate structured attribution path.

## What this establishes and what remains open

The product performs the specified calculation on original source characteristics without requiring artificial formatting defects. Its guardrails preserve returns and optional missing identifiers while exposing repeated rows for a decision. The automated test does not establish that an analyst finds this easier, prefers it, saves time, or needs it in their own work.

To test those claims, give a participant only [the task brief](participant-task.md), the source file and the public app. Keep [the facilitator guide](facilitator-guide.md) and reference answers separate. The guide compares the same outcome in the participant's normal tool and TableReady, records assistance and incomplete attempts, and asks for actual reasons to use or reject the product. It starts with a pilot; one participant cannot establish general demand or causal savings.

[Pilot status](pilot-status.json) has no completed human sessions. [Session results](session-results.csv) contains a header only. Tester selection is awaiting the user's response. No invitations have been sent by the assistant.

## Reproduce and inspect

```sh
node scripts/validate-reference.mjs
```

This uses installed Playwright Chromium and Python 3, uploads only the public reference to the local browser file input, and defaults to the public app. `VALIDATION_BASE_URL` can select another app instance. The independent calculator can also run alone:

```sh
python3 scripts/validate_reference.py
python3 scripts/validate_reference.py --bundle validation/evidence/reference-evidence.zip
```

- [Independent profile and totals](evidence/reference-baseline.json)
- [Downloaded-bundle reconciliation](evidence/reference-reconciliation.json)
- [Observed hosted run](evidence/reference-browser.json)
- [Actual downloaded evidence ZIP](evidence/reference-evidence.zip)
- [Review screen](evidence/reference-review.png) and [result screen](evidence/reference-result.png), visually inspected.

The observed engine scan was 29.5 ms, and the single automated run took 1,721 ms including static network loading, UI actions, screenshots and verification. Neither is an analyst completion time or a comparison with a normal human workflow. The first execution stopped because the verifier expected the short UI label `Ready`; it was corrected to the actual `Ready for this calculation`, then passed. No product change was needed.

## Source

Chen, D. (2015), [Online Retail, UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/352/online+retail), [DOI 10.24432/C5BW33](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The source variable definition identifies unit prices as sterling. No endorsement implied.
