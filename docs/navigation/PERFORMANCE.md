# Performance

Method: record the revision, OS, viewport, cold/warm state, fixture and sample count. For web use a production build and a separate headless context; collect navigation timing, LCP/CLS and interaction timings without moving the goalposts between runs. On native collect a release-build frame trace for drawer, tab and fold transitions; measure route-content readiness, not Metro bundle compile time. Record both the baseline and candidate. Local smoke and TypeScript runs do not establish a production performance budget.

## CI status

The navigation draft's [GitHub Actions run](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46504667429/job/142155665292) built the web bundle and both native bundles. The size gate failed: affected web routes were 394–817 gzip bytes over their configured limits, iOS Hermes was 27,648 bytes over, and Android Hermes was 19,948 bytes over. These are measured bytes, not frame timings. Do not raise the limits or mark the production performance gate passed on the strength of a local smoke. The later overage on main at 7bf00d6c was fixed by removing code from the bundles; the budgets in `docs/perf/budgets.json` did not change.
