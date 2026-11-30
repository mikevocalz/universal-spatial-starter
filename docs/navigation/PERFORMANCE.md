# Performance

Method: record the revision, OS, viewport, cold/warm state, fixture and sample count. For web use a production build and a separate headless context; collect navigation timing, LCP/CLS and interaction timings without moving the goalposts between runs. On native collect a release-build frame trace for drawer, tab and fold transitions; measure route-content readiness, not Metro bundle compile time. Record both the baseline and candidate. Local smoke and TypeScript runs do not establish a production performance budget.
