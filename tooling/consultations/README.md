# Installed reschedule check

Use a disposable migrated loopback PostgreSQL database ending in _test and a local API pointed at it. Disable notification delivery. Use one connected Maestro device running an English test build pointed at that API. Sign in with a synthetic customer with one upcoming booked consultation and exactly one open alternative from the same advisor. Use different clock times for the two slots. Open Consultations at the top.

From the repository root set ATELIER_TEST_DATABASE_URL, SOURCE_ID (booking), TARGET_ID (open alternative), TARGET_TIME (the alternative's local hour and minute, e.g. 3:45), and INSTALLED_SHA from the build record. Run `node tooling/consultations/verify.mjs` with workspace dependencies installed. The script compares the supplied revision with HEAD. Verify the installed binary against its build record separately.

The first flow selects the alternative. The runner increments only that test offer's revision to induce a real stale submission. The second flow must see the conflict, reselect and save. Check the three screenshots alongside result.json and record the device and OS. A failed run may leave the offer revision advanced or the booking moved. Reset the disposable fixture before repeating.
