# TableReady FAQ

## What does TableReady verify?

TableReady checks whether the included records can support its defined calculation:

**Net sales by country = sum of quantity × unit price, including signed returns.**

It checks required date, quantity, unit price and country values; parsing under confirmed date and number conventions; and mapped-field formatting. It also flags exact duplicate candidates, negative prices, country labels differing only in letter case, and C-prefixed invoices whose quantities are not negative. The cancellation check requires a mapped invoice column.

Amounts use decimal arithmetic. Totals are summed before displayed values are rounded to two decimal places. Exclusions do not contribute to the reviewed result.

## What does “Ready for this calculation” mean?

At least one record remains included, blocking issues have been corrected or explicitly excluded, and warnings have been reviewed. If any records were excluded, the interface says **“Ready with exclusions.”**

Readiness describes the stated checks and approved decisions. It does not certify the underlying transactions, the completeness of the export, or accounting revenue recognition.

## What still needs verification against the source?

The analyst or source owner must establish:

- Whether quantities, prices, dates and country values reflect the actual transactions.
- Whether repeated rows are separate legitimate transactions or accidental copies.
- Whether returns, cancellations, negative prices and zero prices reflect the intended business treatment. Zero prices are accepted by the current calculation rules.
- Whether the file contains all records needed for the intended report period.
- Whether every included amount uses the declared currency and the confirmed conventions match the source.
- Whether a manual correction or exclusion is justified by reliable source information.

TableReady does not connect to an order system, verify geographic labels, convert currencies, or infer unavailable facts. The date range describes included calculable records; it does not establish that the source export is complete for that period.

## Does acknowledging a warning prove the value is correct?

No. It records a review decision and its reason. Acknowledging an exact-repeat warning retains the records; it does not establish their business legitimacy. Candidates are never automatically deleted.

A manually entered value is checked for supported formatting and validity. The app cannot independently establish whether that replacement is factually correct.

## How are missing values and returns handled?

Missing or unparseable required values need a source-verified edit or an explicit exclusion. A warning acknowledgement cannot clear those blocking issues. Missing customer IDs do not block this country-level calculation. Invoice number is optional, although omitting it prevents the invoice-prefix cancellation check.

Negative quantities remain signed returns, contributing quantity × unit price. With a nonnegative unit price, they reduce net sales. Negative prices require explicit review. A record can still be explicitly excluded for another reason; the reason and exclusion remain visible in the evidence bundle.

## Is the original subtotal a verified baseline?

It is the subtotal calculable from the original records under the confirmed conventions. Its coverage is shown alongside it. An incomplete subtotal must not be treated as a complete original total or as evidence of money recovered after review.

## What do the change log and source hash establish?

The change log records approved edits, exclusions and warning acknowledgements with stable source-record references. The record map relates reviewed CSV rows to those references. Undo restores the preceding decision state within the current tab; reloading clears the session.

The source-file SHA-256 identifies the exact input bytes. A matching hash supports byte identity, not the truth or business origin of the file's contents. Keep the original file and downloaded bundle for later review.

## Why do the two example results differ?

| Dataset and stated review policy                                                                                    | Included | Excluded | Included returns | Displayed net sales |
| ------------------------------------------------------------------------------------------------------------------- | -------: | -------: | ---------------: | ------------------: |
| Unchanged reference conversion; retain all source rows and acknowledge repeat candidates                            |    5,000 |        0 |               72 |         £102,189.24 |
| Built-in demonstration; apply the disclosed corrections and exclusions, then acknowledge original repeat candidates |    4,995 |        7 |               71 |         £101,205.59 |

The demonstration adds documented formatting defects, unavailable or invalid critical values, and two appended copies to the reference conversion. One explicitly excluded record is a return with an unavailable price. Both calculations have been independently reconciled under their stated policies; repeated transactions have not been independently verified as legitimate.

See the [fixture manifest](../public/fixtures/fixture-manifest.json), [reference validation](../validation/README.md), and [calculation scope and export details](../README.md#the-calculation-and-its-limits).
