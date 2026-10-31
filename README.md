# TableReady

[Open the deployed app](https://tableready-codes-projects-48d92751.vercel.app) · Public staging alias on Vercel.

[Latest browser review and fixes](docs/BROWSER-REVIEW-2026-10-28.md): 20 engine tests and 12 browser tests, including the supplied Downloads CSV and additional edge cases.

[Unchanged-reference validation and usefulness pilot](validation/README.md): a new hosted check on the original reference conversion, independently reconciled to £102,189.24; participant testing is prepared and awaits actual observations.

Prepare one sales CSV for **net sales by country**, with explicit, reversible review decisions and a portable evidence bundle.

[FAQ: what TableReady verifies and what still needs source verification](docs/FAQ.md).

The app is static React + TypeScript + Vite. CSV parsing, validation, decimal aggregation and ZIP creation run in a Web Worker. There is no application server, upload endpoint, account, database, analytics, runtime AI or API credential.

## Run and verify

```sh
npm ci
npm run dev
```

Open http://localhost:5173. To check the application:

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

The browser suite uses an isolated Chromium profile, not your signed-in browser. It covers the full example journey, undo, exported decimal reconciliation, manual verified edits, identifier preservation, returns, invalid files, byte/record/column limits, local-only file processing, mobile overflow, session clearing and automated WCAG checks. Screenshots and the verified example ZIP are written to `output/playwright/`.

## The calculation and its limits

Net sales is the sum of quantity × unit price, including signed returns, over the dates represented by included records. This is a defined sales-export calculation, not accounting revenue recognition. The analyst declares one currency; no conversion or independent currency verification is performed.

Supported input is one UTF-8, comma-separated CSV with a header and at most 10 MiB, 50,000 data records and 100 columns. Duplicate or blank headers, malformed records, invalid UTF-8 and workbooks are rejected. Blank physical lines are ignored; source-record numbers count parsed data records excluding the header. Required fields are date, quantity, unit price and country. Invoice number is optional; all unmapped columns remain unchanged strings. Recognised aliases are suggested; multiple matching aliases require an explicit choice.

The analyst confirms currency, date order and number separators before scanning. Dates require four-digit years and valid calendars; ISO timestamps or confirmed local formats are supported, without timezone conversion. Numbers use a confirmed decimal separator with optional correctly grouped thousands. Currency symbols, exponential notation, internal spaces and nonfinite values are rejected. Numbers are limited to 24 digits and 24 decimal places; the 120-digit decimal context covers every supported product and 50,000-record sum, including mixed magnitudes. Display rounds half-up to two places only after summing; exports also include exact unrounded totals.

Normalisation proposals are exact: surrounding whitespace, supported grouped numbers, and date serialisation. Ordinary ungrouped decimals do not require cosmetic removal of trailing zeros. Proposed changes are never applied until selected and approved. Missing critical values require a verified manual edit or exclusion; they cannot be acknowledged away. Negative prices, C-prefixed invoices with nonnegative quantities, exact duplicates and country labels differing only in case need explicit review. Country matching is exact; there is no fuzzy merging. Missing customer IDs do not block the country report.

The working table is derived from immutable source records plus approved decisions. Every edit, exclusion and warning acknowledgement has stable source references, a timestamp and a reason. Undo removes the last decision and restores checks and totals. At least one included record must remain. The original subtotal is always labelled with calculable coverage. Exclusions remain visible and never contribute to totals.

Everything stays in tab memory. Reloading clears the file and decisions; leaving warns until an evidence bundle has been downloaded. Exported CSV text is preserved, including leading zeros and formula-like strings; import columns as text when using spreadsheet software.

## Evidence bundle

The reviewed ZIP is enabled only when blocking issues are fixed or excluded and warnings are acknowledged:

- `reviewed.csv`: reviewed included rows, original column order, unmapped values intact.
- `excluded-records.csv`: excluded working rows, source numbers and reasons.
- `country-sales.csv`: country counts, exact totals and declared currency.
- `change-log.csv`: approved actions and before/after values.
- `record-map.csv`: exported CSV record to immutable source-record mapping.
- `readiness-report.json`: conventions, mappings, checks, coverage, exact totals, decisions, limitations, source SHA-256, attribution and ordinary report-context notes.
- `README.txt`: how to interpret and reopen the bundle.

For reproducing the result, reopen `reviewed.csv` using the conventions in the report. Reviewed dates are ISO; decimal-comma numbers remain decimal-comma. Source-file hashes identify the exact uploaded bytes, including original line endings and BOM.

## Reproducible UCI sample

Source: [Chen, D. (2015), Online Retail, UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/352/online+retail), [DOI 10.24432/C5BW33](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No endorsement implied.

The sample uses the first 5,000 workbook data records in worksheet order, without filtering. Excel date serials are rendered as equivalent ISO timestamps rounded to the workbook's second resolution. Other source cell strings are retained, including Excel's decimal serialisation tails. We do not silently round source prices to pennies.

`public/fixtures/online-retail-reference.csv` is the reference conversion. `online-retail-demo.csv` adds 12 disclosed formatting problems, five unavailable/invalid critical values and two appended copies. `fixture-manifest.json` records every introduced change, SHA-256 hashes, original characteristics and independently computed Python Decimal totals. Natural returns, missing customer IDs and repeated rows are distinguished from introduced changes.

Reproduce with Python's standard library; no workbook library is required:

```sh
curl -L --fail --output /tmp/tableready-uci.zip 'https://archive.ics.uci.edu/static/public/352/online%2Bretail.zip'
python3 scripts/prepare_fixtures.py /tmp/tableready-uci.zip
```

Reference: 5,000 records, 72 returns, exact subtotal `102189.23999999999951810` GBP. The disclosed walkthrough normalises formatting, explicitly excludes source records 25, 66, 104, 142, 182, 5001 and 5002, and acknowledges the remaining original duplicate candidates. Its result is **4,995 included, 7 excluded, 71 included returns, net sales £101,205.59** (exact `101205.58999999999951810`). One excluded record is a return with an introduced unavailable price; returns are never automatically removed.

## Code map

- `src/engine.ts`: strict intake, conventions, checks, immutable derivation and decimal summaries.
- `src/session.ts`: worker-owned dataset, decision history, undo and preview pagination.
- `src/worker.ts` / `src/client.ts`: request/reply boundary; input rows never enter a server request.
- `src/export.ts`: readiness-gated ZIP and audit records.
- `src/App.tsx` / `src/styles.css`: Open → Review → Export interface, paginated previews, accessible controls and notes.
- `tests/engine.test.ts`: golden totals, edge cases, 50,000-duplicate stress case and export round trips.
- `tests/browser/workflow.spec.ts`: complete user journeys, network observation and automated accessibility checks.

## Delivery and demo

`npm run build` produces `dist/`. `vercel.json` sets static hosting and security headers. No environment variables are required. The CSP allows only same-origin application resources; the app has no telemetry or external font requests. Hosting still receives normal requests for static assets and the public example file, never the analyst's uploaded CSV.

See `docs/DEMO.md` for the two-minute walkthrough and honest Wispr evidence status, and `docs/LEARNING.md` for architecture and verification lessons. Measured timings are observations from the development machine and automation, not claims about human time savings or financial impact.

[Submission preparation](submission/README.md) contains concise submission copy, a recording handoff, the final checklist and the automated product reference. Shikhar will produce the final demo video. Genuine Wispr evidence and personal workflow context remain required; the entry has not been submitted.
