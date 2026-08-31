---
name: wechat-like-workbench
description: Build, customize, validate, or package a local Chrome/Edge extension that turns pasted WeChat or chat records into a reviewed queue of supported like, vote, and assist links. Use when the user wants the extension, a site adapter, UI customization, or a release package; do not use for covert account automation or bypassing site protections.
---

# WeChat Like Workbench

Create a Manifest V3 browser extension that keeps chat parsing local, shows a reviewable task list, requests access only to selected sites, and performs each supported action with observable status.

## Choose the mode

- **Create:** Scaffold the bundled working extension into the user's requested directory:

  ```bash
  python3 scripts/scaffold_extension.py <output-directory>
  ```

- **Customize:** Inspect the target extension before editing. Preserve its existing behavior and styling unless the user asks to change them. For website-specific support, read [references/architecture.md](references/architecture.md).
- **Validate:** Run the extension tests first, then the skill validator:

  ```bash
  npm test --prefix <extension-directory>
  node scripts/validate_extension.mjs <extension-directory>
  ```

- **Package:** After validation, create a distributable ZIP:

  ```bash
  python3 scripts/package_extension.py <extension-directory> <output.zip>
  ```

Before a public release, read [references/release-checklist.md](references/release-checklist.md).

## Required behavior

- Treat pasted chat records as input; do not inspect or automate the WeChat client.
- Extract HTTP(S) links, use nearby text to identify like/vote/assist intent, deduplicate conservatively, and show the queue before execution.
- Keep an explicit user action such as **Start processing** immediately before any live external action.
- Use optional host permissions and request only the origins present in the selected queue.
- Keep chat contents, credentials, cookies, and tokens on the device. Never export or log authentication data.
- Prefer official site APIs when available. Otherwise use a narrow per-site adapter and verify a visible state change.
- Return `manual` for uncertain buttons, authentication gates, CAPTCHA, cross-origin frames, Canvas controls, or unsupported sites. Do not bypass protections or claim universal compatibility.
- Test automatic clicking against the bundled local demo page. Do not test likes on a live account without the user's explicit approval at action time.

## Implementation guidance

- Start from `assets/chrome-extension`; reuse it instead of recreating the dashboard and executor.
- Keep the generic button detector conservative. Add exact selectors only for domains the user places in scope.
- Preserve the status vocabulary: `pending`, `opening`, `processing`, `success`, `already`, `manual`, `unverified`, `failed`, `denied`, and `stopped`.
- Avoid server components unless the user explicitly needs synchronization or team use. The default product is local-only.
- For visual changes, edit CSS tokens first and preserve the spacious hierarchy, keyboard focus, readable contrast, and disabled/running states.

## Delivery

Provide the unpacked extension directory, a ZIP when requested, Chrome installation steps, test results, and a short list of supported/unsupported sites. Do not describe a heuristic adapter as guaranteed support.
