# TableReady: architecture and verification notes

## The useful boundary

The product checks one calculation against one file. It does not claim that syntactically valid source facts are true. Readiness therefore uses explicit checks and record counts, not a confidence score. “Ready with exclusions” is a materially different outcome from including every source record.

The worker owns the original string arrays. Approval creates separate decision records; derived working rows are rebuilt from the original plus those decisions. This makes undo explainable and source references stable. Pagination keeps the rendered table bounded even though all validation and aggregation inspect the complete dataset.

CSV import must begin as strings: enabling automatic conversion would destroy identifiers such as `000078`. UTF-8 decoding is fatal, duplicate headers are rejected before field mapping, and every record must match the header width. These checks protect the contract before business rules run.

## Decimal arithmetic is a contract

Using a decimal library is only the first step. Inputs need bounded precision, and the arithmetic context must cover the largest supported sum across mixed integer and fractional scales. TableReady permits up to 24 digits and 24 decimal places and uses precision 120. An adversarial test combines a 48-digit product with a tiny fractional product to catch premature rounding. Display rounds after aggregation; exact values remain in exports.

The UCI workbook contains small numeric serialisation tails. The fixture converter retains them rather than introducing an undocumented monetary rounding rule. Python Decimal computes independent reference totals; JavaScript checks both the overall result and every country. The browser export is reopened and recalculated independently as a further boundary check.

## What testing changed

- Cosmetic trailing zeros are already valid decimal input; readiness no longer demands their removal.
- Decimal-comma proposals preserve that convention so a later scan cannot interpret a normalised value differently.
- Duplicate evidence is bounded to counts and examples, avoiding a quadratic explosion when many records are identical. Batch decision matching uses a set rather than repeated array searches.
- Warnings are acknowledged against the row and the displayed evidence. Editing relevant evidence invalidates the old acknowledgement.
- Controls are disabled while a worker action is pending, preventing rapid selections from being lost when the completed action refreshes the review.
- Automated accessibility checks caught low contrast in the initial restrained palette. Text contrast and small labels were improved, with keyboard focus and dialog trapping retained.
- A browser screenshot startup issue was isolated from application behavior by using Playwright's matching Chromium and disabling GPU acceleration in the test runner.
- The first browser-side independent Decimal check used its default precision and failed against a longer exact result. The verifier now declares its precision explicitly. A verifier's numeric assumptions require review too.

## Verification interpretation

Live testing caught a byte-level delivery error: reading CSVs as ordinary text while preparing an inline deployment payload normalised CRLF to LF. Totals remained correct, but the sample SHA-256 no longer matched its manifest. Source files are now uploaded as base64 of the original bytes, and the hosted browser test checks the manifest hash. Calculation agreement alone would have missed this provenance failure.

Passing automated tests provides evidence for the tested contracts and observed journeys; it is not proof of every possible input or source fact. Network observations use a private sentinel file and verify that uploaded contents never appear in requests. The source also contains no upload path, telemetry, persistence or runtime AI. Same-origin static requests are expected.

Performance measurements should name the machine, fixture, operation and timing method. Browser automation duration is not analyst completion time. No productivity percentage or financial benefit has been measured.

## Remaining human evidence

Genuine Wispr use must be performed and captured by the user. No dictation event or hackathon submission is claimed by automated tests. Business legitimacy of duplicate lines and source corrections remains the analyst's decision.
