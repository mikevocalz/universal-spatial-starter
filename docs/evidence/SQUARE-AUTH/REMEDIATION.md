# Post-#97 release remediation candidate

Base: d4876ef4aac96fe4a02e13eaa7f1849fd162940a. No approval to enable, merge, publish or deploy is implied.

- The merged host already routes membership queries through AsyncLocalStorage to the transaction connection; a real disposable PostgreSQL one-connection-pool regression now exercises concurrent disconnects and membership checks.
- Idle pool errors receive a sanitized error handler.
- Scope controls distinguish an active stored grant from historical scopes or a revoked individual access token.
- Disconnect uses a locked metadata-only operation and clears ciphertext only after the provider confirms full grant revocation; failure preserves the record.
- Callback cutoff is captured after exchange and before introspection, while the original grant start remains a stale callback guard. Regression tests cover old and newer revocations.
- The earlier generic 401/403/404 revoke failure fix remains intact.

All new tests require execution on the new PR head; this document is not a passing-test report. The provider calls in the tests are fixtures, not real Sandbox evidence. Issue #110 remains the external Sandbox lifecycle gate. Browser onboarding only; direct native OAuth is not claimed. Independent security review, current CI and explicit publication/activation approval remain required.
