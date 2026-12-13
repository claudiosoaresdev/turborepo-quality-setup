---
name: turborepo-quality-setup
description: Use quando o usuário quiser deixar pronta a parte de qualidade de um monorepo Turborepo criando os pacotes compartilhados em config/ — eslint, prettier, typescript, commitlint, lint-staged, husky, vitest e playwright — mais o CI, com um commit validado por pacote numa branch feature/quality-config (gitflow se o repo usar). Triggers - "configurar qualidade no turborepo", "criar os pacotes de config", "pacotes de eslint/prettier/tsconfig compartilhados", "husky e commitlint no monorepo", /turborepo-quality-setup.
license: MIT
metadata:
  author: claudiosoaresdev
  version: "1.1.0"
---

# turborepo-quality-setup

Cria em um Turborepo um conjunto padronizado de pacotes de qualidade, já validado em projetos reais. Os arquivos são **cópias fiéis** em `templates/`. O escopo (`@<nome-da-raiz>`) é trocado pelo script. Não reescreva nenhuma config à mão: o script aplica, formata e valida cada passo.

Resultado: `config/{prettier,typescript,eslint,commitlint,lint-staged,husky,vitest,playwright}`, configs da raiz que reexportam os pacotes, tarefas no `turbo.json`, `.nvmrc`, `.github/workflows/ci.yml` e uma seção `## Qualidade` no README. São 9 commits numa branch `feature/quality-config`, cada um validado antes.

## Arquivos desta skill

- `scripts/quality-setup.mjs`: `detect`, `apply <passo>` e `finish <passo>`
- `templates/config/*` e `templates/root/*`: os arquivos, com `__SCOPE__` no lugar do escopo
- `templates/readme-section.md`: a seção do README

`<skill>` é a pasta desta skill (onde está este `SKILL.md`), por exemplo `~/.claude/skills/turborepo-quality-setup`, `~/.codex/skills/turborepo-quality-setup` ou a pasta do plugin. Use o caminho absoluto real.

Rode sempre da raiz do repo. Defina `Q` como **função** (variável com espaços não funciona no zsh):

```bash
Q() { node "<skill>/scripts/quality-setup.mjs" "$@"; }
```

Cada chamada do Bash é um shell novo: repita a definição no início de cada comando, ou use o caminho completo.

## 1. Pré-checagem

```bash
git status --short
Q detect
```

| Resultado | Ação |
|---|---|
| Working tree sujo | Pergunte se o usuário quer commitar ou guardar antes. Sem como perguntar (execução autônoma), pare e relate: não commite nem descarte mudanças alheias por conta própria |
| `hasConfigWorkspace: false` | Registre `config/*` nos workspaces (skill `turborepo-setup`) antes de seguir |
| `isGitRepo: false` | `git init` antes, pois o husky precisa de `.git` |
| `conflicts` não vazio | Liste os arquivos ao usuário e compare com `templates/`. Só use `--force` no passo correspondente com o ok dele |
| `packageManager` diferente de npm | Funciona: pnpm usa `workspace:*` e `allowScripts` só entra no npm. Use o install desse gerenciador |
| Existe `AGENTS.md` mandando ler os docs do turbo | Leia `docs/README.md` do `turbo` instalado e `guides/tools/vitest.mdx` antes dos passos vitest, playwright e ci, que mexem no `turbo.json` |

## 2. Branch

Descubra o fluxo do repo antes de criar a branch:

```bash
git config --get gitflow.initialized; git rev-parse -q --verify develop; git branch --show-current
```

| Situação | Branch |
|---|---|
| Repo usa gitflow (`gitflow.initialized` ou branch `develop`) | `git flow feature start quality-config`; sem a CLI git-flow, `git checkout -b feature/quality-config develop` |
| Repo sem `develop` (fluxo com `main` + PRs, ou repo novo) | Pergunte se quer adotar gitflow. Se não, `git checkout -b feature/quality-config` a partir da branch atual, e a entrega vira um PR ou merge nela |

Nunca crie `develop` sem o usuário pedir, e nunca commite direto em `main`.

## 3. Um passo por commit, nesta ordem

`prettier` → `typescript` → `eslint` → `commitlint` → `lint-staged` → `husky` → `vitest` → `playwright` → `ci`

Para **cada** passo:

```bash
Q apply <passo>
npm install                      # ou pnpm install / yarn / bun install
Q finish <passo>                # formata o que foi tocado e valida
git add -A
git commit -F .git/quality-setup/COMMIT_MSG --trailer "<attribution da sessão>"
```

- `finish` terminou com `FAIL`? Não commite. Leia a saída, corrija a causa e rode de novo.
- `apply` saiu com código 2 (arquivo existente diferente)? Nada foi gravado. Mostre a diferença ao usuário.
- A mensagem de commit vem pronta do script (conventional commits, em português). Use-a como está.
- Sem regra de attribution na sessão, tire o `--trailer`.
- A partir do passo `husky`, os hooks ficam ativos: `pre-commit` roda o lint-staged e `commit-msg` roda o commitlint. É o esperado.

Depois do `husky`, prove o hook (deve falhar e não criar commit):

```bash
git commit --allow-empty -m "Mensagem errada." ; git log --oneline -1
```

## 4. Validação final

```bash
rm -rf node_modules && npm ci
npm run format:check
npx turbo run lint check-types test build --force
```

## 5. Fechar a feature (só com o ok do usuário)

```bash
git flow feature finish quality-config --no-ff
```

No gitflow, isso gera `Merge branch 'feature/quality-config' into develop`, e o commitlint ignora merges. Se o finish recusar com `develop has diverged from 'origin/develop'`, a develop local só tem commits ainda não enviados, o que é normal antes do push. Use o merge manual abaixo, que não mexe no remoto, e não use `--force`. Sem a CLI git-flow: `git checkout develop && git merge --no-ff feature/quality-config && git branch -d feature/quality-config`. Fluxo sem `develop`: ofereça abrir um PR (ou fazer o merge na branch de origem, se o usuário preferir). Não faça push sem pedido.

## Observações (o porquê de cada escolha)

| Ponto | Detalhe |
|---|---|
| TypeScript fixo em **6.0.3** | O `typescript-eslint` e o `eslint-config-next` exigem `>=4.8.4 <6.1.0`. O TS 7 (nativo) quebra o lint. O passo `typescript` faz o downgrade e avisa. Diga isso ao usuário. Quando os dois aceitarem o TS 7, atualize `quality-setup.mjs` e esta linha |
| ESLint **10** | Resolve a config a partir do diretório de cada arquivo, então o lint-staged na raiz usa o `eslint.config.mjs` de cada app, sem flag |
| Prettier separado do ESLint | `eslint-config-prettier` desliga as regras de estilo; a formatação fica com o Prettier (`format`, lint-staged e `format:check` no CI). Sem `eslint-plugin-prettier`: lint mais rápido e a mesma política da skill `nextjs-quality-setup` |
| Escopo dos imports internos | `config/eslint/base.mjs` lê o escopo do próprio `package.json`, então nada é fixo no código |
| Preset `next` do ESLint | Só carrega com o pacote `next` instalado, que vem do app Next. Falhar fora de um app Next é esperado |
| Lint no pacote de prettier | Entra só no passo `eslint`, para todo commit ficar verde |
| `config/.gitkeep` | Removido no primeiro passo |
| Husky | `prepare: husky config/husky` e hooks com `chmod +x`. O `_/` é gerado e já se ignora sozinho. Confira se `git config core.hooksPath` = `config/husky/_` |
| `npx --no -- commitlint` | O `--no` evita baixar pacote no hook |
| `allowScripts.fsevents: false` | O npm 11 avisa de install scripts não revisados. O `fsevents` vem do vite |
| Playwright | O pacote só tem peer dependency. `@playwright/test` e os browsers entram no app que tiver e2e |
| Tarefa `transit` no turbo | É o padrão do guia de Vitest do turbo: `test`, `lint` e `check-types` dependem de `^build` + `transit` para cache correto entre pacotes |
| CI | Só o job de qualidade. Um job de e2e depende de um app web: adicione quando existir |
| `turbo.json` de outro projeto | Tarefas específicas de outro projeto (ex.: `db:generate`) não fazem parte. Não as copie |

## Resumo para o usuário

No fim, informe:
- os 9 commits (hash e título)
- o resultado da validação
- o downgrade do TypeScript, se houve
- que o preset `next` e o Playwright dependem dos apps
- se a feature foi fechada (merge na `develop`), virou PR, ou continua na branch
