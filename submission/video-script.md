# TableReady final video script — target 1:55

This is the detailed recording plan for Shikhar's final submission video. The [official maximum is two minutes](https://www.wemakedevs.org/wispr#submission). The [judging criteria](https://www.wemakedevs.org/wispr/judges) include the problem, meaningful Wispr use, a functioning app and a clear demo. This plan is paced for about 200 spoken words, including the suggested genuine dictation. Rehearse and measure the finished file; these are planned timings, not a measured recording.

Use the **built-in demonstration**, which has documented introduced defects. Its final total is **£101,205.59**. The unchanged reference test has a different total, £102,189.24; do not combine its figures or export with this take.

## Prepare before recording

1. Open [TableReady](https://tableready-codes-projects-48d92751.vercel.app) in a fresh tab. Keep the browser at desktop width, 100% zoom if readable, and record a 16:9 area at 1080p or better. Keep the cursor visible and enable microphone capture for the genuine Wispr clip. Close unrelated tabs and turn off notifications.
2. Rehearse the complete example once. Then start a fresh tab for the take; reloading clears review decisions. Save the three reason strings below where you can copy them easily.
3. Prepare a genuine Wispr development clip and the actual **Wispr Flow → Insights → Your usage** card. The card screenshot must also be submitted separately; showing it in the video does not replace that attachment.
4. Record screen actions at a comfortable pace. You can record the voiceover separately and edit clips to these timings. Cut waiting, scrolling and repeated pagination; preserve the actual actions and decisions. Where navigation is shortened, a small `Navigation shortened` caption makes the cut clear. No long logo animation or music is needed.
5. For any personal introduction, describe your actual work. The default opening below states the product's purpose without inventing sales employment, clients, user adoption or measured savings.

## 0:00–0:10 — State the problem

**Show:** The live TableReady opening page with the URL briefly visible. Keep the upload area and `Explore the example` card in view. A small title can read `TableReady · Sales CSV readiness`.

**Say:**

> I built TableReady to answer one question: can this sales CSV support net sales by country, and what needs review first?

If a short, factual sentence about your own data work is available, use it in place of part of this opening, without lengthening the segment.

## 0:10–0:25 — Show real Wispr use

**Show:** Your actual coding assistant or documentation workflow. Focus its input field, activate Wispr using your configured shortcut, and speak a useful instruction. Keep the real dictation indicator and resulting text visible. Show the actual resulting documentation edit or assistant output after it completes; shorten the waiting interval in the edit.

If you already have footage of a genuine requirement or correction, use that and describe the actual change. Otherwise, the following is a useful documentation follow-up you can actually perform now in this project:

**Say before dictating:**

> Here’s a real documentation follow-up through Wispr.

**Actually dictate into the coding assistant:**

> Add a FAQ explaining what readiness verifies, what remains uncertain, and how the two example datasets differ.

Capture the real request and the real resulting edit. Do not type the example and describe it as dictated. This footage demonstrates the recorded follow-up; it does not establish that every earlier development step used voice. If narrating broader Wispr use, describe only tasks you actually performed.

**Optional small caption:** `Genuine development follow-up · Wispr Flow`.

## 0:25–0:38 — Open and confirm

**Show these actions:**

1. Return to the live app and select **Explore the example**.
2. Briefly show the suggested mappings: `InvoiceDate`, `Quantity`, `UnitPrice`, `Country`; invoice number is optional.
3. Show **GBP**, **Day first**, **Decimal point**.
4. Check **I confirm the column matches…**, then select **Check report readiness**.

Keep the example disclosure visible briefly. Add a small caption if helpful: `UCI Online Retail · CC BY 4.0 · Demonstration changes disclosed`.

**Say:**

> This is a UCI retail sample with documented demonstration changes. I confirm the columns, pounds sterling, day-first dates, and decimal-point numbers before scanning.

## 0:38–0:55 — Make one correction visible and reversible

**Show these actions:**

1. In **Formatting**, point to source record **#7**, Country: `"  United Kingdom "` → `"United Kingdom"`.
2. Select all **12 proposed changes** and choose **Apply 12 corrections**.
3. Show the check clearing.
4. Choose **Undo last decision**; scroll to the top if the button is offscreen. Show the formatting check return.
5. Select all 12 and apply again.

**Say:**

> Here, spaces would split a country group. I review the before and after, approve the formatting corrections, then undo and reapply. The original file stays unchanged.

## 0:55–1:09 — Resolve unavailable critical values explicitly

**Show these actions:**

1. Open **Missing or invalid values**.
2. Briefly show a missing or unparseable value.
3. Select all five affected records.
4. Paste this review reason:

```text
Demo: required source values unavailable; explicitly excluded, not inferred.
```

5. Select **Exclude 5 selected records**.

These are source records **25, 66, 104, 142 and 182**. This is a disclosed demonstration choice; it is not a general rule to exclude incomplete business records.

**Say:**

> I explicitly exclude five demo rows with unavailable or invalid values, rather than inventing facts. One is a return with an unavailable price.

## 1:09–1:28 — Show that duplicate handling is a decision

**Show these actions:**

1. Open **Duplicate candidates**.
2. Navigate to the last page; in the current example that is page 8. Shorten repetitive pagination in the edit.
3. Select **only source records #5,001 and #5,002**, the two appended copies disclosed in the fixture manifest. Do not select all candidates for this exclusion.
4. Paste this review reason:

```text
Two appended copies disclosed in the fixture manifest.
```

5. Choose **Exclude 2 selected records**.
6. Now select all **153 remaining issues**. This checkbox applies across the check, not only the visible page.
7. Paste this reason:

```text
Disclosed demo: retain original repeat lines; business legitimacy unverified.
```

8. Choose **Keep & acknowledge warnings**.

**Say:**

> I exclude only the two copies added to the demonstration. I retain the original repeat candidates with a recorded acknowledgement; their business legitimacy still needs source verification.

Do not present those acknowledgements as evidence that the original repeated transactions are correct.

## 1:28–1:43 — Verify the result

**Show these actions:**

1. Choose **Verify & export**.
2. Hold the top of the result page for about six seconds. Point to **Ready with exclusions**, **101,205.59 GBP**, **4,995 included**, **7 excluded**, **0 unresolved** and the country table.
3. Scroll down far enough to show the **71 included returns**, signed value **−1,838.83 GBP**, and the original subtotal's **4,997 of 5,002** calculable coverage. Keep these above the bottom edge or any captions.

**Say:**

> The reviewed total is one hundred and one thousand, two hundred and five pounds, fifty-nine pence. Returns still subtract, and exclusions remain visible alongside the result.

The return statement applies to the 71 included returns. One return was explicitly excluded in the critical-value step. The original subtotal is incomplete; do not describe the before/after difference as money recovered or savings.

## 1:43–1:55 — Download the evidence and close

**Show:**

- **1:43–1:47:** Select **Download evidence bundle**. Show the current take's downloaded ZIP and its extracted filenames. Record this as a separate clip if downloading/extraction takes longer, then cut the wait.
- **1:47–1:52:** Open `change-log.csv` as text or in a viewer with columns preserved. Show a formatting decision with its source record, before, after and reason. Use the file from this take, not an older rehearsal with different decisions.
- **1:52–1:55:** Show the actual Wispr usage card. Overlay `TableReady` and the public app URL, or put the clickable URL in the video description as well. Keep the usage information legible.

**Say across the segment:**

> The ZIP contains the reviewed CSV, exclusions, country totals, and the change log. CSV processing stays in the browser, with the original file unchanged.

## Result card to check while rehearsing

| Item                         | This demo's expected result |
| ---------------------------- | --------------------------: |
| Source records               |                       5,002 |
| Included                     |                       4,995 |
| Excluded                     |                           7 |
| Unresolved                   |                           0 |
| Included returns             |                          71 |
| Signed return value          |                  −£1,838.83 |
| Reviewed net sales           |                 £101,205.59 |
| Original calculable subtotal |                 £101,257.49 |
| Original coverage            |              4,997 of 5,002 |

The evidence ZIP contains `reviewed.csv`, `excluded-records.csv`, `country-sales.csv`, `change-log.csv`, `record-map.csv`, `readiness-report.json` and `README.txt`.

## Final checks

- Measure the exported video's actual duration: **120 seconds maximum**, target **115 seconds**. Do not append a long outro or count on the player trimming the file.
- Watch the exported file once with sound. Numbers and labels must match this guide; the Wispr dictation should be audible and genuine, and text should be readable.
- Keep the demonstration-data disclosure. Make no claims about analyst adoption, human time savings, or an entirely voice-built history that have not been established.
- Check the final video link in a signed-out/private window. Submit the app URL, final video, real usage-card screenshot and actual personal/Wispr account as the four listed materials.

The narration-only companion is [video-narration.txt](video-narration.txt). The earlier [automated product recording](assets/TableReady-product-demo.webm) is a visual reference, not genuine Wispr evidence or the final user-made video.
