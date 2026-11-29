# Sentry alerts and monitors

Set up by hand in Sentry after the projects exist ([sentry.md](sentry.md), step 1). Nothing here is created by code. Sentry now groups alerting under Monitors: issue and metric conditions are monitors, and notifications (email, Slack, a ticket) are alert actions connected to them.

- Alerts: https://docs.sentry.io/product/monitors-and-alerts/alerts/
- Creating an alert: https://docs.sentry.io/product/monitors-and-alerts/alerts/create-alerts/
- Monitors, including metric monitor settings: https://docs.sentry.io/product/monitors-and-alerts/monitors/
- Uptime monitoring: https://docs.sentry.io/product/monitors-and-alerts/monitors/uptime-monitoring/

Each monitor below exists once per environment (`staging`, `production`), filtered on `environment`, because the starter sends both to the same projects. `development` gets none.

## 1. New and regressed issues (issue alert)

Projects: `atelier-mobile`, `atelier-web`.

- When: a new issue is created, or an issue changes from resolved to unresolved (regression).
- Filter: `environment` is `production` (one monitor) or `staging` (a second).
- Then: notify the team channel; in production also the on-call person. Staging notifies the channel only.
- Rate: at most once per issue per 30 minutes.

Add a second production rule for the money paths, with a lower threshold: issue seen more than 5 times in 10 minutes and tag `domain` is one of `checkout.stripe`, `purchase.revenuecat`, `entitlements.sync`, `webhooks`. These domains are set by `captureDomainError` (packages/observability/README.md).

## 2. Crash-free sessions (metric monitor)

Project: `atelier-mobile`. Crash-free sessions come from the native SDK's release health sessions; a native crash or a fatal JS error marks the session crashed.

- Data source: releases, metric crash-free session rate.
- Filter: `environment:production`; a second monitor for `environment:staging`.
- Window: 1 hour.
- Thresholds, production: warning below 99.5%, critical below 99%. Staging: critical below 98%.
- Resolve when back above the warning threshold.
- Action: critical notifies on-call; warning notifies the channel.

Watch new releases in the Releases view as well: a release with a crash-free rate under the previous release's is the first thing to check after an EAS rollout.

## 3. Web uptime (uptime monitor)

Project: `atelier-web`.

| Environment | URL | Interval | Timeout |
| --- | --- | --- | --- |
| production | the production domain, `https://<domain>/` | 1 minute | 10 s |
| staging | the staging (Preview) domain, `https://<staging-domain>/` | 5 minutes | 10 s |

- Method `GET`, expect a 2xx. `/` is fully static (`ensureStatic`), so a failure is the host, DNS or TLS, not app code.
- Environment field on the monitor: `production` or `staging`, so uptime issues land beside that environment's errors.
- Action: production notifies on-call after 3 consecutive failures; staging notifies the channel.
- Vercel Deployment Protection blocks unauthenticated requests to Preview URLs. For staging, monitor a domain without protection or add Sentry's uptime user agent to the protection bypass.

## 4. Optional

- Performance: a metric monitor on p75 LCP for `transaction:/` in production (web), warning above 2.5 s.
- Mobile app start: p75 cold start above 3 s for the latest production release.
