@AGENTS.md

## Code style

- Use `useTranslations()` without a namespace and pass full keys (e.g., `t("models.search")`), never `useTranslations("models")` with `t("search")`. This keeps it easy to grep which keys are in use.

## Development Instructions

### Package Manager

- MUST use `bun` as the package manager.
- Do NOT use npm, yarn or pnpm.

### hero-next integration contract (also covers shared dependency versions)

@hero-next/docs/integration.md

### Build & Verification

- After completing code changes, run `task build` to verify the project builds successfully.
- Do NOT run `task clean` under any circumstances.
