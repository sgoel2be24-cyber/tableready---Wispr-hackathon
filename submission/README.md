# TableReady submission preparation

Status: **written product materials complete; not submitted**. Shikhar will make the final demo video. Personal workflow context, genuine Wispr evidence and a shareable final video link are still required.

Start with [the concise submission copy](submission-copy.md), [recording handoff](recording-handoff.md) and [final checklist](final-checklist.md). The longer [entry draft](entry-draft.md) remains supporting detail. The personal/Wispr paragraph awaits the participant's factual account.

For recording, use [the exact 1:55 video script](video-script.md) and [narration-only text](video-narration.txt).

The official [challenge](https://www.wemakedevs.org/wispr) and [schedule](https://www.wemakedevs.org/wispr/schedule) were checked on 31 October 2026. The listed deadline is **31 October 2026, 11:59 pm IST**. The [submission page](https://www.wemakedevs.org/wispr/submit) currently requires account sign-in; account-specific form fields have not been inspected. No entry has been sent.

## Required materials

| Material                                     | Current state                                                                                                                                                               |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Working project link                         | [Public TableReady app](https://tableready-codes-projects-48d92751.vercel.app); latest reviewed deployment was read back as READY on 31 October.                            |
| Demo, at most two minutes                    | Shikhar will produce the final video. `assets/TableReady-product-demo.webm` is an 82.92-second automated product reference, without genuine Wispr interaction or voiceover. |
| Wispr Insights usage-card screenshot         | **Awaiting the user's actual screenshot.** Do not manufacture usage counts.                                                                                                 |
| Problem, intended user and Wispr explanation | [Entry draft](entry-draft.md); own-work context and actual Wispr use await the user's description.                                                                          |
| Final shareable demo URL                     | **Pending.** A local video or private GitHub file is not a judge-accessible video link.                                                                                     |

The [official judging page](https://www.wemakedevs.org/wispr/judges) asks for a real problem in the participant's own work, meaningful Wispr use and a functioning project with a clear demonstration. The intended sales-analysis audience is established; the participant's personal connection must be stated accurately.

The submission page was rechecked at 10:51 UTC (16:21 IST) on 31 October: it still says **Sign in to submit** and exposes no entry fields. Native-app access to retrieve the usage card failed to start, so no actual card or usage count has been captured by Codex.

## Review the prepared materials

- Open `assets/index.html` locally to watch the product walkthrough and inspect the final screenshot.
- `assets/TableReady-demo-evidence.zip` was downloaded from the public app during the recording. Its source hash, included/excluded counts, signed returns and exact total are checked by the recorder.
- `demo-recording.json` identifies the automation method, scene timings, video hash, duration and freshly checked calculation.
- `package-verification.json` records local video playback, desktop/mobile review and an independent Python Decimal recalculation of the downloaded CSV, including each country, returns and exclusion references.
- [Browser review](../docs/BROWSER-REVIEW-2026-10-28.md) documents the prior 20 engine and 12 hosted browser passes, including the supplied Downloads CSV. These full suites were not rerun simply to produce this recording.

Only attributed UCI demonstration data belongs in these materials. The supplied Downloads CSV remains outside the repository and submission assets.

## Finish with genuine evidence

1. Provide the actual own-work problem and how Wispr was used during development. Name concrete tasks and corrections, without inventing a session or productivity gain.
2. Capture the real Wispr Insights usage card. If recording further development dictation, show an actual spoken requirement, correction or documentation change and the resulting work. An assistant-typed note does not establish voice use.
3. Finish a demo of at most two minutes that includes the required Wispr context. The product-only draft can guide the walkthrough; it is not evidence of meaningful Wispr use by itself. Do not append footage that takes the final video over the limit.
4. Upload the final video to a user-approved host, confirm access without the creator's account, and add its URL and the usage-card screenshot to the actual submission form after signing in.
5. Review the populated entry and obtain final confirmation before sending. Independently verify the submission receipt afterward.

## Reproduce the product recording

From the repository root, with its installed Playwright Chromium and bundled ffmpeg:

```sh
node scripts/record-demo.mjs
```

The script uses the public app unless `DEMO_BASE_URL` is set. It saves the captioned WebM, a screenshot, a downloaded evidence bundle and a JSON receipt. It stops if the downloaded calculation differs from the disclosed fixture, a runtime page error occurs, or the saved video exceeds 120 seconds. Raw recordings stay ignored under `output/playwright/submission-recording/raw/`.

Scene holds are presentation pacing. Video length and automated run duration are not measurements of an analyst's task time. No financial benefit, user adoption, business legitimacy of repeated source lines, or accounting-revenue certification is claimed.
