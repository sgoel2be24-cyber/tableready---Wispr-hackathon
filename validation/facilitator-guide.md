# Facilitator guide — keep separate from the participant task

This is a pilot to test usefulness, not a customer-validation claim in advance. The developer has tested functionality. No human session or productivity gain should be reported until the participant actually completes the exercise.

## Recruit and select data

Start with someone who prepares reports from transaction-level sales exports. The creator can perform a self-test, but prior exposure and technical familiarity must be recorded. Do not describe that result as independent analyst validation. The assistant must not send invitations without explicit authorization; Shikhar can share the participant brief directly.

The unchanged public reference conversion is ready for a first pilot. It is historical, from the same source underlying the demo, and was used during development. It is not a held-out customer export. If the participant has an actual, unmodified sales CSV, ask them to use it locally in the browser. Private rows and exports need not leave their computer. Record only consented aggregate results and observations. Do not assume a real file is single-currency or uses the same fields; assess fit before making claims.

For the public-reference exercise, the supplied policy retains every source row. This makes the numerical result comparable while preserving uncertainty about natural repeated lines. For a real business export, the source owner must establish any exclusion or retention policy; do not copy the reference policy blindly.

## Before testing

1. Record participant role, whether this resembles an actual task, usual tool, prior TableReady exposure and whether they are the creator. Use an anonymous participant ID; a name or email is unnecessary.
2. Give only `participant-task.md`, the input file and the two tool links. Keep expected answers, the demo recording and this guide separate.
3. Flip a coin for tool order and record it. A single participant cannot remove learning effects; the second attempt may benefit from the first. Do not interpret one paired run as a causal productivity measurement.
4. Start each attempt with the file available and tools open but no calculation or review performed. Use the same hardware, file and outcome requirements. Record setup delays separately.
5. Ask permission before recording their screen or voice. Written notes and saved output are enough if they prefer. Do not collect unrelated private application content.

## Observe without coaching

Start a timer when the participant begins interpreting the task; stop only when they have checked and saved the required output. Record pauses, assistance, abandoned attempts, errors and any corrections. A 15-minute stop is an administrative limit for this pilot, not a measured product promise.

Let the participant use normal in-app help or their usual tool's documentation. Do not point out controls or tell them what to click. If intervention is necessary, record the exact prompt and time; the run is then assisted. Avoid praising the product or correcting their interpretation before the attempt finishes.

## Observe these outcomes

| Question                                         | Evidence to record                                                                                                    |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Can they finish?                                 | Complete, incomplete or abandoned; tool order; elapsed time; help requested.                                          |
| Is the result correct under the supplied policy? | Compare totals, country totals, included counts, returns and saved source values with the independent reference.      |
| Do they understand uncertainty?                  | Their explanation of repeated rows and what readiness does and does not establish. Record their actual words.         |
| Does the evidence help?                          | Can they locate the source references, decisions and exclusions, or produce equivalent evidence in their normal tool? |
| Is there a real use case?                        | A concrete recent task and their choice of tool for that task, including reasons against TableReady.                  |

Keep raw observed times and feedback. Compute no saving when an attempt is incomplete, materially assisted, based on a different task, or omits required checks/evidence. Any difference from one comparable pair is an observation from that pair, not a general efficiency claim.

## Reference answers — reveal after the exercise

The independent calculation is retained in `evidence/reference-baseline.json`. Source SHA-256: `f9b30a5a3a5c3775237670b24f1838addee52025a55affcb3db1b658f00f91ee`.

| Measure                                 | Expected value under the retain-all policy |
| --------------------------------------- | -----------------------------------------: |
| Included / excluded records             |                                  5,000 / 0 |
| Net sales displayed                     |                                £102,189.24 |
| Net sales exact                         |               102189.23999999999951810 GBP |
| Signed returns                          |           72 records; −£1,866.33 displayed |
| Period represented                      |                          1–2 December 2010 |
| Exact-repeat groups / candidate records |                                   74 / 153 |
| Missing optional customer IDs           |                                      1,205 |
| Zero-price records                      |                                         12 |

All 153 duplicate-candidate warnings must receive explicit review before export. No value edits or exclusions are necessary for this numerical policy. The source has no missing required fields in this sample. Optional missing IDs remain untouched. Zero prices are allowed by the current calculation checks; their commercial meaning is not established.

The correct interpretation is: the calculation reconciles under declared conventions and the retain-all policy; the factual validity of source transactions and duplicate legitimacy remain unverified. A blanket acknowledgement alone does not settle those business questions.

## Interpretation after a session

- A correct unassisted completion supports usability for this participant and task.
- Confusion, accidental exclusions, a false belief that readiness certifies source facts, or difficulty recovering a decision identifies a specific product problem to reproduce and fix.
- A preference for the usual tool, or no comparable real task, weakens the proposed value for that participant. Preserve the reason rather than adding unrelated features automatically.
- One successful session does not establish demand, willingness to pay, broad adoption or universal time savings.

Enter actual observations in `session-results.csv`. It starts with a header only. Update `pilot-status.json` only after evidence arrives; do not turn planned sessions into completed sessions.
