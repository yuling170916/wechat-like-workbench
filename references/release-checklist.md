# Release checklist

## Skill package

- `SKILL.md` has valid frontmatter and no unfinished placeholders.
- `agents/openai.yaml` has a concise description and a default prompt that mentions `$wechat-like-workbench`.
- Runtime scripts use only the standard library or document any additional dependency.
- The repository contains no personal chat records, account data, cookies, tokens, or credentials.

## Browser extension

- Manifest version is 3.
- Broad host patterns are optional permissions, not required install-time permissions.
- The manifest does not request `cookies`, `debugger`, `history`, or clipboard permissions.
- The queue requires review and an explicit Start action.
- Stop and manual-fallback behavior remain visible.
- The local demo and parser tests pass.
- The extension version is updated for a release.

## Repository

- Keep the MIT license, screenshot, installation instructions, limitations, and safety notes.
- Do not commit generated ZIP files, real chat exports, browser profiles, or unlicensed Refero assets, screenshots, or fonts.
- Claim support only for domains with a tested adapter. Describe other pages as best-effort or manual.

## Verification commands

```bash
python3 scripts/scaffold_extension.py /tmp/wechat-like-workbench-test --with-dev-files
npm test --prefix /tmp/wechat-like-workbench-test
node scripts/validate_extension.mjs assets/chrome-extension
python3 scripts/package_extension.py assets/chrome-extension /tmp/wechat-like-workbench.zip
```

