# Reference data

The tests check this library against results from other, independent sources.
The files and numbers below are copied from other open-source projects, unchanged,
with their licenses. None of their code is used.

## From klausbrunner/solarpositioning (MIT)

<https://github.com/klausbrunner/solarpositioning>, commit
`a3bc0b523354cc87af362e78f40ffbd3d7752e04`, directory
`src/test/resources/net/e175/klaus/solarpositioning/test/`.

| File | What it holds | Used in |
|---|---|---|
| `spa_reference_testdata.csv` | 527 azimuth/zenith values computed by NREL's own `spa.c` (revised 08-SEP-2014), 1910–2210, Auckland, Brasília, Longyearbyen, Singapore | `tests/reference.test.ts` |
| `jpl_events.csv` | Rise, set and transit at −0.8333°, −6°, −12° and −18° for 14 places and dates (both poles, polar-day edges, the date line), computed with Skyfield 1.55 and JPL DE440s | `tests/reference.test.ts` |
| `usno_reference_testdata.csv` | Sunrise/sunset from the US Naval Observatory annual tables, 2020, Anchorage, Auckland, Brasília, Singapore | `tests/reference.test.ts` |
| `usno_reference_testdata_civil.csv` | Civil twilight from the same USNO tables | `tests/reference.test.ts` |
| `usno_reference_testdata_extreme.csv` | Sunrise/sunset at Longyearbyen and McMurdo from USNO, through polar day and night | `tests/reference.test.ts` |

USNO times have minute resolution and are the events inside the UTC day of the row.
`jpl_events.csv` uses the UTC day `[start, end)`, TT − UT1 = 69.184 s and the
apparent, unrefracted, topocentric centre of the sun.

```
Copyright (c) 2013, Klaus A. Brunner.

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL
THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

## Numbers quoted in the tests

- **NREL TP-560-34302, Appendix A.5** (Golden, Colorado, 2003-10-17 12:30:30 −7h):
  every intermediate value, as listed in pvlib-python's `tests/test_spa.py`
  (<https://github.com/pvlib/pvlib-python>, commit `ee9c0e7`, BSD-3-Clause,
  Copyright (c) 2023 pvlib python Contributors, (c) 2014 PVLIB python Development
  Team, (c) 2013 Sandia National Laboratories), and the zenith, azimuth, incidence,
  sunrise and sunset printed by NREL's `spa_tester.c`.
- **pvlib-python** `tests/test_spa.py`: the Julian day cases from Meeus, the three
  synthetic sunrise/sunset cases and the USNO sunrise/sunset times for Golden and Beijing.
- **solarpositioning** `SPATest.java` (MIT, as above): the 2012 and year-6000 positions.
- **sffjunkie/astral** `src/test/test_sun_utc.py` (<https://github.com/sffjunkie/astral>,
  Apache-2.0): London twilight times from timeanddate.com.
- **mourner/suncalc** `test/accuracy.test.js` (<https://github.com/mourner/suncalc>,
  BSD-2-Clause): astronomical twilight that does not happen, from JPL Horizons.
