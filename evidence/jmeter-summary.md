# JMeter local run

| Scenario | Samples | Errors | Mean ms | p95 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| JM-01 Room browsing | 60 | 0 | 2.2 | 5 | 22 |
| JM-02 Date availability | 80 | 0 | 1.6 | 3 | 5 |
| JM-03 Booking validation | 50 | 0 | 1.5 | 3 | 7 |

Target: loopback fixture. Gate: exact sample counts, expected payload and HTTP status, and each sample at or below 2000 ms.
