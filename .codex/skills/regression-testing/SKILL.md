---
name: regression-testing
description: Create and update regression, unit, and integration tests for frontend and backend changes. Use when Codex changes behavior, validation, forms, routes, or shared helpers and should add tests that prevent the same bug from returning.
---

# Regression Testing

## Rules

1. Add tests for the changed behavior, not only for implementation details.
2. Prefer small unit tests for pure helpers and validation.
3. Add integration tests for route handlers, service functions, and cross-module flows.
4. Cover the bug that was reported and the nearby failure mode that would regress next.
5. Keep tests explicit and readable. Do not overfit to mocks when the real contract can be asserted.
6. Validate input formatting, bounds, empty responses, authorization, and role behavior when they are part of the change.

## Final Check

Before finishing, verify:

- Each user-facing fix has at least one regression test.
- Shared helpers are tested separately from UI wiring.
- Backend changes have a direct service or route-level test.
- The test names describe the behavior clearly.
