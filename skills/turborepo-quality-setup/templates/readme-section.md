## Qualidade

Configs compartilhadas em `config/`, consumidas por cada app/pacote:

| Pacote                           | Uso                                                                    |
| -------------------------------- | ---------------------------------------------------------------------- |
| `__SCOPE__/eslint-config`        | `eslint.config.mjs` — presets `base`, `react` e `next`                 |
| `__SCOPE__/prettier-config`      | `prettier.config.mjs`                                                  |
| `__SCOPE__/typescript-config`    | `tsconfig.json` — `base`, `node`, `library`, `react-library`, `nextjs` |
| `__SCOPE__/vitest-config`        | `vitest.config.mjs` — presets `node` e `react`                         |
| `__SCOPE__/playwright-config`    | `playwright.config.mjs` — `createPlaywrightConfig({ port, command })`  |
| `__SCOPE__/commitlint-config`    | `commitlint.config.mjs` da raiz                                        |
| `__SCOPE__/lint-staged-config`   | `lint-staged.config.mjs` da raiz                                       |

Scripts da raiz: `test`, `test:cov`, `test:e2e`, `format`, `format:check` e
`commit` (commitizen, conventional commits).

Hooks do git ficam em `config/husky` (instalados pelo `prepare`): `pre-commit`
roda o lint-staged e `commit-msg` valida a mensagem com o commitlint. O CI
(`.github/workflows/ci.yml`) roda format:check, lint, check-types, test e build.
