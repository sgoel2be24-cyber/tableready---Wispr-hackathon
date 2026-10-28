# Verification — 28 October 2026

This records the original release verification. See [the later browser review](BROWSER-REVIEW-2026-10-28.md) for the current deployment, additional findings and fixes, and expanded test results.

Public app: https://tableready-codes-projects-48d92751.vercel.app

The final staging deployment is `dpl_EQPWFdqRdTFAy5JvtrHUXBiet85x` in the `tableready` Vercel project. Its state was independently read back as `READY`, and the public alias was checked to point to that deployment. Only that staging alias has a public protection override, so the app can be opened without a Vercel account. Other project deployment URLs retain their default protection.

## Completed checks

| Check | Result |
| --- | --- |
| Production build: `npm run build` | Pass |
| Engine: `npm test` | 20 tests pass |
| Local browser suite | 5 tests pass before deployment; final browser validation performed on hosted build |
| Hosted browser: `npm run test:browser -- --config playwright.live.config.ts` | 5 tests pass |
| WCAG 2 A/AA and 2.1 AA axe checks | No automated violations in Open, Setup, Review and Export |
| npm audit | 0 reported vulnerabilities, including development dependencies |
| Source byte identity | Hosted example SHA-256 matches the fixture manifest |
| Independent decimal calculation | JavaScript agrees with Python Decimal reference overall and per country |
| Downloaded ZIP round trip | Reviewed rows recompute the displayed result; exclusions, source map and counts reconcile |
| Privacy observation | Only same-origin static GETs; no uploaded sentinel text in request URLs or bodies |
| Mobile layout | 390 × 844 viewport, no document overflow; setup and correction flow pass |

The engine tests also exercise 50,000 identical-row candidates with bounded evidence, ambiguous dates, decimal-comma round trips, signed returns, missing optional identifiers, leading zeros, stale acknowledgement invalidation, undo, malformed records, unsupported encoding, all intake limits, and very large plus very small decimal contributions.

## Reconciled demonstration

| Measure | Verified result |
| --- | ---: |
| Source records | 5,002 |
| Included | 4,995 |
| Explicitly excluded | 7 |
| Unresolved | 0 |
| Included return records | 71 |
| Signed return value, displayed | −£1,838.83 |
| Reviewed net sales, displayed | £101,205.59 |
| Reviewed net sales, exact | 101205.5899999999995181 GBP |
| Original calculable coverage | 4,997 of 5,002 source records |
| Original calculable subtotal, displayed | £101,257.49 |

Original workbook characteristics are not labelled introduced defects. In particular, the missing customer IDs do not block this report. One deliberate critical-value defect affects a return; the walkthrough explicitly excludes it with a reason. No negative quantity is automatically removed or made positive.

## Observed performance

One hosted run on macOS arm64, Apple M5, 16 GiB RAM, Node 26.8.2 and Playwright 1.64.1 with its isolated Chromium build:

- Readiness check over the 5,002-record demo: **23.2 ms** in the worker at final export. This measures validation and aggregation, excluding CSV reading, network loading, ZIP generation and UI rendering.
- Complete automated example journey: **4.288 s**, including screenshots, accessibility checking, corrections, undo, exclusions, warning review, hosted network access and ZIP download/reconciliation.
- All five hosted browser tests: **11.1 s**.

These are single-run observations, not benchmark distributions, analyst completion times, productivity improvements or financial claims. Human task completion has not been measured.

## Inspectable artifacts

- `output/playwright/live-results.json`: final hosted test results.
- `output/playwright/observed-workflow.json`: timing, machine, source counts, exact total and observed request paths.
- `output/playwright/verified-example-bundle.zip`: ZIP actually downloaded by the passing hosted browser flow.
- `output/playwright/01-open-desktop.png`, `02-review-before.png`, `03-export-desktop.png`: hosted desktop views.
- `output/playwright/04-open-mobile.png`, `05-review-mobile.png`: hosted mobile views.
- `public/fixtures/fixture-manifest.json`: introduced changes, source hashes and independent Python reference totals.
- `docs/deployment-receipt.json`: scoped deployment, file-hash and verification receipt.

## Material findings and remaining evidence

The initial palette failed automated contrast checks; text contrast and small labels were corrected. Initial numeric verification used an insufficient default Decimal context; the verifier now declares its precision. Live deployment testing found that a text-based transport had normalised fixture line endings. The final deployment uses base64 byte-preserving uploads and passes the original manifest hash check.

The first Vercel API deployment defaulted to production when the target was omitted. Final delivery uses an explicit staging target and public staging alias. The original bootstrap deployment is not the reviewed delivery URL. The local CLI token is stale; the authenticated Vercel connector was used to deploy and read back state.

Genuine Wispr dictation and screen-recorded submission evidence remain to be performed by the user. An installed application and typed browser-test notes do not prove real dictation. No human task-time study or hackathon submission has been performed. Automated checks do not verify the truth of every source fact or the business legitimacy of repeated rows.
