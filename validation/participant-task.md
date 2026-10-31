# TableReady pilot — participant task

Please try this task without a walkthrough from the developer. We want to learn where the product helps and where it gets in your way. Difficulty or deciding against using it is a useful result.

## The file and business instruction

Use the [reference sales CSV](https://tableready-codes-projects-48d92751.vercel.app/fixtures/online-retail-reference.csv), not the built-in demonstration file. It is a conversion of historical public UCI Online Retail records, without the deliberate defects added to the demo. Unit prices are in GBP.

Prepare net sales by country for the period represented in the file:

**Net sales = sum of quantity × unit price, including signed returns.**

For this numerical comparison, retain every source record and every original value. Identify repeated records and other uncertainties, document that they need source-owner follow-up, and keep them in the calculation. This retention policy does not establish that repeated transactions are legitimate. Missing optional customer IDs should not be filled in.

## Task

Complete the same assignment using your usual tool and [TableReady](https://tableready-codes-projects-48d92751.vercel.app), in the order given by the facilitator. Use the same file and business instruction for both. You may use normal help in each tool. Avoid the developer's walkthrough, verification scripts and expected answers until both attempts finish.

For each attempt, produce:

1. Overall net sales, country totals, included record count, return count and signed return value.
2. A short explanation of what remains uncertain and how those records were treated.
3. Saved output sufficient for another person to reproduce the calculation and understand the treatment of records. Use whatever evidence your normal process provides; the formats do not need to match.

Count time spent checking and saving evidence, as well as calculating. If you need help, say what you were trying to do and where you got stuck. Stop after 15 minutes on either attempt if you cannot finish, and report the unfinished state.

## Feedback after both attempts

- What did you expect the product to do? What was unclear or unnecessary?
- What did the readiness result establish, and what did it leave unverified?
- Which approach would you use again for this task, and why?
- Does this resemble work you actually do? What was the most recent example?
- Which data formats or steps in your real workflow would prevent you from using it?

If you are the project creator, note that you are already familiar with the interface. Your experience is a creator self-test, rather than an independent first-use observation.

## Source

Chen, D. (2015), [Online Retail, UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/352/online+retail), [DOI 10.24432/C5BW33](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The reference CSV uses the first 5,000 workbook data records in worksheet order. Workbook dates were converted to ISO timestamps; other source cell strings were preserved. No endorsement is implied.
