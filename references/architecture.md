# Architecture

Read this reference when changing the parser, executor, permission model, or adding support for a real website.

## Data flow

```text
pasted chat text
  -> local parser
  -> reviewed and deduplicated queue
  -> exact-origin permission request
  -> background worker opens one tab
  -> page detector or site adapter
  -> visible state verification
  -> dashboard status update
```

The default build keeps parsing, queue state, and execution coordination inside the browser extension. It does not require a server.

## File map

- `dashboard.html`, `dashboard.js`, `styles.css`: review queue and execution controls.
- `lib/parser.js`: link extraction, context classification, and deduplication.
- `background.js`: queue coordination, tab lifecycle, and optional-origin permissions.
- `content.js`: conservative page inspection, click handling, and result verification.
- `demo.html`, `demo.js`, `demo.css`: safe local test target.
- `tests/parser.test.mjs`: parser fixtures and regression tests.

## Adding a supported site

1. Define the exact hostname and action that is supported.
2. Prefer stable semantic signals: accessible names, visible labels, `aria-*`, and documented `data-*` attributes. Avoid generated class names, screen coordinates, and image matching.
3. Add a hostname-gated detector before the generic detector.
4. Detect the already-liked state before clicking.
5. Verify the changed state after clicking; do not treat a click event alone as success.
6. Add representative fixtures and tests without committing real chat records or credentials.
7. Request only the exact runtime origin. Keep broad URL patterns optional, never required at installation.

If more than three domains require substantial custom logic, split adapters into separate modules. For one small adapter, keep the implementation direct.

## Stop conditions

Return `manual` or `unverified`, and do not blindly retry, when:

- the intended control is ambiguous;
- authentication is missing or expired;
- CAPTCHA, anti-bot checks, an inaccessible iframe, Canvas, or a custom gesture blocks reliable verification;
- the page requires a multi-step action the adapter does not explicitly support;
- the visible state does not change after the action.

