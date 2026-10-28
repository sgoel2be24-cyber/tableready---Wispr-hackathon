# Browser review — 28 October 2026

The live TableReady workflow was reviewed in a visible Paradev browser pane, then tested with additional sales fixtures, the supplied Downloads CSV and automated Chromium checks. Findings below were reproduced through the interface before being fixed. This is the implementation author's review, not an independent second reviewer's opinion.

Reviewed app: https://tableready-codes-projects-48d92751.vercel.app

## Findings and fixes

| Priority | Reproduced behavior | Final behavior |
| --- | --- | --- |
| P1 | After excluding every record, the empty-check “Verify the result” link opened a page labelled “Ready with exclusions.” The ZIP was correctly blocked, but the label was false. | Every export entry point checks readiness. Zero included records stay in Review with a restore action; the export page cannot render a false ready state. |
| P2 | Changing a column mapping left the previous confirmation checked. | Every mapping change invalidates confirmation. Missing or reused source columns block confirmation and scanning. |
| P2 | Files without sales fields could enable the scan button, followed by one missing-field error at a time. | The setup screen lists the missing required fields and explains the need for a sales export. Manual mapping of valid custom headers remains supported. |
| P2 | A stalled local file read left the interface busy with no cancellation action. | Local reads use an abortable FileReader, opening progress and Cancel opening. Slow-read guidance is shown. Cancelling resets the worker, and late callbacks cannot replace a subsequently opened file. The hidden file input is disabled during processing. |
| P3 | A file containing only a negative-price warning initially opened an empty Duplicate candidates check. | Review starts at the first check with an outstanding issue. Single-record correction and exclusion labels were also corrected. |

## Supplied Downloads CSV

`DSL-StrongPasswordData (1).csv` was successfully opened in both the local app and the updated deployed app through the browser file input:

- 4,629,134 bytes; 20,400 parsed data records; 34 columns.
- Observed headers include `subject`, `sessionIndex`, `rep`, and the `H.`, `DD.` and `UD.` measurements.
- None of the four required sales fields are present: date, quantity, unit price and country.
- The updated app identifies the missing matches and disables confirmation and scanning. No sales total or reviewed export is presented for this file.
- Browser-computed source SHA-256: `4a7086f601052e307eff24a4bc525c8d104662f8ba06da1ac8080e70a6d55789`.

The original file was only read. Its data and screenshots of its row values are not included in the repository or deployment. Network observation during the deployed-file test showed one same-origin static GET, no request body, no other origin and no runtime exception. The separate sentinel-file browser test also checks that uploaded text does not appear in request URLs or bodies.

The first terminal and browser read attempts stalled. The underlying OS/file-provider cause was not established. After switching to the cancellable reader, the browser successfully read the supplied file. Native computer control of Paradev was unavailable, so the completed test used the authorized browser-pane controls.

This file is useful for testing CSV intake and unsupported-schema handling. TableReady's current product scope remains the stated sales calculation; it does not provide general measurement-data or password analysis.

## Data and workflow verification

A separate seven-record sales fixture exercised whitespace/date/number corrections, individual and batch approval, verified manual edits, exact duplicates, missing prices, letter-case country variants, cancellation quantities, negative prices, returns, exclusions and undo.

After explicit decisions, the app and independently computed Python Decimal result both produced **3.45 GBP**, with **6 included records, 1 exclusion and one signed return of −0.10 GBP**. Reopening the downloaded bundle confirmed the same total, leading-zero invoice IDs, preserved unmapped text, the exclusion reason, source hash and change-log references. Undoing warning acknowledgement locked export again.

Script-like CSV text rendered as ordinary text. Instruction-like report notes did not change the calculation. The original attributed UCI workflow also continues to reconcile to 4,995 included records, 7 exclusions and displayed net sales of £101,205.59.

The review also covered invalid extensions, malformed records, duplicate headers, invalid UTF-8, size/row/column limits, decimal-comma conventions, custom mappings, file-reset confirmation, reload clearing, missing optional IDs, source previews, keyboard dialog navigation, Escape/focus return and mobile layout. The browser tests check automated WCAG violations in Open, Setup, Review and Export.

## Verification and delivery

- **20 engine tests pass.**
- **12 browser tests pass locally and against the deployed app.**
- **Production build passes.**
- Deployment `dpl_6fLbfwVy3p7v2mWYFPA3KQ38Wnu8` was read back as `READY`; the public staging alias was independently checked to point to it.

Reproduce the local browser review with `npm run test:browser -- --config playwright.review.config.ts`. To check the hosted app, set `TEST_BASE_URL` to its URL and set a separate `TEST_ARTIFACT_DIR`. Review runs preserve the original release evidence rather than replacing it.

Evidence is under `output/browser-review-2026-10-28/`: `regression/results.json`, `hosted/results.json`, the generated evidence bundles, the empty-result and unsupported-field screenshots, and `adversarial-evidence.zip`. The scoped delivery and file metadata are recorded in `docs/browser-review-receipt.json`.

No further blocking defect was reproduced in the tested flows. Automated checks are not proof of all possible CSVs or source facts. Genuine Wispr speech recognition was not exercised; the report-context input and its inert handling were checked.
