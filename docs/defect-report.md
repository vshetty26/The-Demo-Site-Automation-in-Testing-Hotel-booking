# Defect report

## INN-001 · An unfinished reservation is lost on page refresh

| Field | Value |
| --- | --- |
| Environment | Local Breakwater House fixture, Chromium 149 |
| Severity / priority | Minor / P3 |
| Status | Open |
| Preconditions | Open the reservation page with no booking in progress. Use fictional guest details. |
| Steps | Select a room, enter example details, refresh before confirming. |
| Expected | The user can resume the unfinished date and room selection, or receives a warning before losing it. |
| Actual | The fields reset and display no draft-recovery message. |
| Impact | An accidental refresh adds re-entry work. Confirmed reservations stay in the local database. |

[Browser evidence after refresh](../evidence/playwright-draft-reset.png). This issue applies to the coursework fixture.
