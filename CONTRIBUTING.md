# Contributing

Issues and pull requests are welcome.

## Set up

Node 22.12 or newer.

```sh
npm ci
npm run check      # eslint, prettier, tsc, vitest at 100% coverage
```

## Rules

- Every source file under `src/` has a test at the same path under `tests/`, and no source file is over 500 lines.
- Layers only import downwards (`core`, `brand`, `gradient` and `pattern`, `scene`, `node`); eslint enforces it.
- Output is deterministic. A change that moves a golden file is intended or it is a bug: regenerate with `UPDATE_GOLDENS=1 npx vitest run` and say why in the pull request.
- No brand in the generators. A name, colour, mark or font comes from `Brand`; test a new generator with an invented one (`tests/node/invented-brand.test.ts`).
- Commit only assets whose licence allows redistribution, and add them to `NOTICE`. Do not add a font to the repository without its licence text.
- Record user-visible changes in `CHANGELOG.md`.

## Licence

Your contribution is licensed under Apache-2.0, like the rest of the code.
