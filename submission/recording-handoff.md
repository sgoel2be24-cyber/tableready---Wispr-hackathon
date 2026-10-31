# Recording handoff for Shikhar

Use [the final timed video script](video-script.md) for the exact 1:55 shot list, narration and copyable review reasons. This page remains the shorter background handoff.

You are making the final demo video. The existing 82.92-second automated walkthrough is a product reference, not the final entry or evidence of Wispr use. The [official limit is two minutes](https://www.wemakedevs.org/wispr#submission); aim for 1:45–1:55 so the final title and ending fit.

## Before recording

- Open https://tableready-codes-projects-48d92751.vercel.app in a fresh tab at desktop width. Use the public UCI example, not the Downloads password dataset or private customer data.
- Have one genuine Wispr interaction ready to show: an actual development requirement, correction or documentation change and its resulting work. If recorded now, describe it as work performed now; do not imply it occurred earlier.
- Capture the actual **Wispr Flow → Insights → Your usage** card. Keep the required usage information visible and inspect the screenshot for unrelated private information.
- State your real personal connection to the problem. Intended users are analysts preparing a country-level sales report.

## A practical two-minute sequence

| Time      | Show                                                                                                                           | Explain                                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:15 | Your real problem and genuine Wispr development interaction                                                                    | Name the task you actually dictated, where it went and what changed. Use your real words and experience.                                                              |
| 0:15–0:30 | Explore the example; confirm mappings and conventions                                                                          | TableReady checks readiness for net sales by country. The UCI sample and demonstration changes are disclosed. Confirm GBP, day-first dates and decimal-point numbers. |
| 0:30–0:50 | Country whitespace before/after; select all 12 corrections; apply; undo; reapply                                               | Every correction is visible, approved and reversible. The original source stays unchanged.                                                                            |
| 0:50–1:20 | Explicitly exclude the five critical-value records; exclude appended copies 5001 and 5002; review remaining duplicate warnings | Missing facts are not invented. Duplicate candidates require a decision. Retain the original repeated lines only for this disclosed example.                          |
| 1:20–1:40 | Verify & export; scroll to returns and original coverage                                                                       | Show 4,995 included, seven excluded, zero unresolved, £101,205.59 and 71 included returns worth −£1,838.83. Original subtotal coverage is 4,997 of 5,002.             |
| 1:40–1:55 | Download and inspect the ZIP; show the genuine usage card briefly                                                              | Reviewed data travels with exclusions, country totals and a change log. Give the working app link and explain what Wispr actually helped you write.                   |

The timing is a suggested edit, not a measured human task time. Keep screen transitions brief and readable. If you cut waiting or navigation, preserve the actual decisions and final result. Do not imply one continuous unedited take when editing is used.

## Exact example decisions

1. **Formatting:** Select all 12 proposed changes and apply. To demonstrate undo, undo once and apply the same proposals again.
2. **Missing or invalid values:** Select all five affected records. Reason: `Demonstration: required source values are unavailable; explicitly excluded, not inferred.` Exclude them. Source records are **25, 66, 104, 142 and 182**. One is a return whose price is unavailable.
3. **Duplicate candidates:** Navigate to the last page. Select only source records **5001 and 5002**. Reason: `Two appended copies disclosed in the fixture manifest.` Exclude the two records.
4. **Remaining duplicate candidates:** Select all remaining issues. Reason: `Disclosed demonstration: retain original repeat lines; business legitimacy not independently verified.` Choose **Keep & acknowledge warnings**. This preserves the original candidate rows; it does not certify them.
5. Choose **Verify & export**, inspect the result, then **Download evidence bundle**.

| Expected measure             |          Value |
| ---------------------------- | -------------: |
| Source records               |          5,002 |
| Included                     |          4,995 |
| Explicitly excluded          |              7 |
| Unresolved                   |              0 |
| Included returns             |             71 |
| Signed return value          |     −£1,838.83 |
| Reviewed net sales           |    £101,205.59 |
| Original calculable subtotal |    £101,257.49 |
| Original calculable coverage | 4,997 of 5,002 |

Do not say every original return remains after the explicit exclusions. One excluded record is a return with an unavailable price. Negative quantities are never automatically removed.

## Short product narration

Use this as product copy around your own introduction and genuine Wispr explanation:

> TableReady answers one question: can this sales CSV support net sales by country? I confirm the columns and conventions, then inspect the records needing review. Here is a country value before and after trimming whitespace. I approve the change, and undo restores it. Missing critical facts need a verified edit or explicit exclusion. Duplicate candidates stay until I decide. The result includes signed returns, and decimal arithmetic sums quantity times unit price before rounding. This disclosed example has 4,995 included records, seven exclusions and net sales of £101,205.59. The ZIP includes the reviewed CSV and the decisions behind it. Processing stays in the browser.

## Send back for the final entry

Provide the final video URL and the actual usage-card screenshot's path or URL, together with your short personal-workflow/Wispr account. Check the video duration and open its URL in a signed-out/private window. The working app requires no judge account. Keep the repository private unless you choose to share it; the official required project link is the public app.
