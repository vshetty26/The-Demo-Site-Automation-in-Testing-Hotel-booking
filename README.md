# InnCheck

**STQA · Mark Zuckerberg cohort · Case 44 · Hotel booking**

InnCheck automates a local hotel booking fixture, **Breakwater House**. The college catalogue assigns [The Demo Site](https://demo.automationintesting.com/). That address returned HTTP 503 from the execution environment. The fixture implements the case’s core workflows with separate original UI and a SQLite booking service. Every bundled run used the local fixture. The generated booking references are fictional and the service sends no external email or payments.

## Open the app

Python 3.10+ is the only requirement for the booking fixture itself.

```bash
python3 server.py --db demo.sqlite3
```

Open [http://127.0.0.1:8766](http://127.0.0.1:8766). Choose a room, enter future dates and use a fictional name and email such as `guest@example.test`. The server validates dates and capacity, calculates the price, and handles nonoverlapping and overlapping stays in a transaction. Availability uses half-open ranges so check-out and check-in can share a date.

## Booking site and QA dashboard

- Use **Rooms** to select Courtyard Studio or Harbor Loft. The reservation panel keeps the selection, availability action, and price estimate together. Availability and booking outcomes come from the local fixture.
- Open **QA dashboard** in the header, or visit `http://127.0.0.1:8766/qa.html`. Filter the scenario table by tool, inspect JMeter p95 response times, open the Selenium Extent report, and view the traceability matrix and defect evidence.
- The dashboard reads the Selenium and JMeter files in `evidence/`. Its Selenium report was refreshed against this UI. JMeter displays the supplied local baseline. The Cypress row identifies the included spec and Playwright overlap evidence.
- The hotel and room images were generated for this fictional demo. Artwork and fonts are bundled, including the font license files.

## Run the QA suite

For repeatable runs start the fixture with a new temporary SQLite file. Tests reserve known relative dates, so earlier successful runs can leave bookings that affect a rerun against the same database. The Jenkins job creates a clean DB for every run.

| Runner | Command and requirements |
| --- | --- |
| Selenium | `mvn test` with JDK 21, Maven and Chrome. Optional environment variables: `HOTEL_URL` (default: http://127.0.0.1:8766), `CHROME_BINARY` and `CHROMEDRIVER` override driver discovery. Results go to `target/evidence`. |
| Quick Run | `./run-tests.sh [local|live|original]` - Automated runner with server management (local is default and recommended). |
| Cypress | `npm ci` then `npm test` with Node.js 22 LTS and Cypress’s platform dependencies. The spec asserts a successful booking then an overlap failure. |
| JMeter | With Apache JMeter 5.6.3, run the two commands below. The plan targets loopback with separate sequential thread groups. |
| Jenkins | Set the Pipeline script path to `03-inncheck/Jenkinsfile` from the bundle root, or to `Jenkinsfile` in a dedicated project repository. Install Python, curl, Chrome, JDK 21, Maven, Node and JMeter on the agent. The pipeline runs all stages and archives evidence. |

```bash
mkdir -p target
jmeter -n -t load/hotel-load.jmx -l target/load.jtl -j target/jmeter.log
python3 load/summarize.py target/load.jtl
```

For a repeated JMeter run use a fresh output filename or remove the previous JTL. You can set a different local port with `-Jport=8768` and `HOTEL_URL=http://127.0.0.1:8768` for the browser runners, matching the fixture’s `--port`.

## Evidence

| Check | Result |
| --- | --- |
| Selenium Page Object Model and TestNG | 6/6 passed in headless Chromium. Open the [Extent Spark report](evidence/selenium/extent.html) or [run log](evidence/selenium/selenium.log). The report contains actual screenshots. |
| Cypress overlap scenario | Spec included. The execution environment denied the Cypress binary download with HTTP 403. The same confirmation and overlap assertions passed in Chromium via Playwright, with the [confirmation](evidence/playwright-booking-confirmed.png) and [rejection](evidence/playwright-overlap-rejected.png) captured. |
| JMeter | All 190 requests passed across the [three load scenarios](evidence/jmeter-summary.md). Raw results in [JTL format](evidence/jmeter-results.jtl). |
| Traceability and defects | [Traceability matrix](docs/traceability.csv) and one [reproduced fixture defect](docs/defect-report.md). |
| Jenkins | Pipeline supplied for a compatible agent. A Jenkins instance was unavailable for executing it here. |

For a demo, reserve the Harbor Loft for two nights. Submit overlapping dates and inspect the state change. Then open the Extent report, trace the booking case to its requirement and show the JMeter summary.

## UI previews

[Booking page](docs/InnCheck_Booking_Preview.jpg) · [QA dashboard](docs/InnCheck_QA_Dashboard.jpg)
