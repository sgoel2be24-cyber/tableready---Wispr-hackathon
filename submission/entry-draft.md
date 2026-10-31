# Entry draft — requires personal context and Wispr evidence

## Project

**TableReady**

**Tagline:** Prepare a sales CSV for net sales by country, with visible and reversible decisions.

**Working link:** https://tableready-codes-projects-48d92751.vercel.app

**Demo URL:** PENDING — upload the final video and verify judge access.

**Wispr usage card:** PENDING — actual Insights screenshot from the participant's desktop app.

## Problem and intended user

A sales export can produce a plausible total while missing prices, inconsistent country labels or duplicate lines remain unresolved. An analyst preparing net sales by country needs to see which records can contribute, what prevents the calculation, and the effect of each approved decision.

**Personal workflow context — required before submission:** The participant must describe where this problem occurs in their own work. Do not imply sales employment, customer interviews or observed time savings without evidence.

## What it does

TableReady runs entirely in the browser. Open one sales CSV, confirm its columns and conventions, then inspect affected source records. Approve exact formatting corrections, make verified manual edits, explicitly exclude records or acknowledge intentional warnings. Each decision is logged and can be undone.

The result includes signed returns and uses decimal arithmetic, summing quantity × unit price before rounding the displayed total. The app shows included, excluded and unresolved counts, return value, country totals, and the original subtotal with its calculable coverage. Once the stated checks pass, one ZIP carries the reviewed CSV, exclusions, country summary, change log, source-record map and readiness report with the source-file hash.

No missing facts are inferred, duplicates are not automatically deleted, and negative quantities are not automatically removed. Files stay in the current tab; the app has no upload endpoint or runtime AI. Readiness applies to this defined calculation, not verification of every underlying business fact.

## Demonstrated result

The disclosed example uses the first 5,000 records from UCI Online Retail with documented demonstration defects and two appended copies. After the disclosed review decisions: **4,995 included, 7 explicitly excluded, 0 unresolved, 71 included returns, and £101,205.59 net sales**. Original repeated lines are deliberately retained for the example; their business legitimacy is not independently established. One excluded record is a return with an unavailable price.

Source: [Chen, D. (2015), Online Retail, UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/352/online+retail), [DOI 10.24432/C5BW33](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Conversion and deliberate changes are disclosed in the repository fixture manifest. No endorsement is implied.

## How Wispr was used — incomplete

**Await the participant's factual account.** Record the actual dictated development tasks, where the text went, a concrete follow-up or correction, and how it influenced the work. Add the real Insights usage-card screenshot and identify any genuine footage.

The application accepts ordinary OS-dictated notes, with no Wispr API integration. Automated typing tests and the captioned product walkthrough do not demonstrate genuine dictation. Do not submit this paragraph as a completed Wispr-use claim.

## Implementation and validation

React, TypeScript and Vite; Papa Parse without automatic type conversion; decimal.js; fflate; a Web Worker; static Vercel hosting. Input scope is one UTF-8 CSV up to 10 MiB, 50,000 data records and 100 columns.

The 28 October review recorded 20 passing engine tests and 12 passing browser tests locally and on the hosted app, including invalid files, limits, undo, signed returns, exported-total reconciliation, local-only file handling and mobile/accessibility checks. See the repository browser-review report for evidence and limitations. The product recording separately checks the current hosted example's downloaded result. No measured human time-saving or financial claim is made.
