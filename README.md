# Turborepo Quality Setup

[![Release](https://img.shields.io/github/v/release/claudiosoaresdev/turborepo-quality-setup)](https://github.com/claudiosoaresdev/turborepo-quality-setup/releases)
[![Validate](https://github.com/claudiosoaresdev/turborepo-quality-setup/actions/workflows/validate.yml/badge.svg)](https://github.com/claudiosoaresdev/turborepo-quality-setup/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Skill para agentes de IA que monta a parte de qualidade de um monorepo [Turborepo](https://turborepo.com): pacotes de configuração compartilhados em `config/`, configs da raiz, tarefas no `turbo.json` e CI no GitHub Actions. Um commit validado por pacote, numa branch `feature/quality-config`.

> As configs não são escritas de cabeça pelo agente: são templates testados, aplicados por um script que formata e valida cada passo.

## Para que serve

Em um monorepo, cada app e pacote precisa das mesmas regras de lint, formatação, tipos e testes. Esta skill cria essas regras **uma vez**, como pacotes internos (`@<escopo>/eslint-config`, `@<escopo>/typescript-config` etc.), e faz a raiz e os apps reutilizarem esses pacotes.

Resultado:

```
config/
├── prettier/      @<escopo>/prettier-config
├── typescript/    @<escopo>/typescript-config   (presets base, node, library, react-library, nextjs)
├── eslint/        @<escopo>/eslint-config       (presets base, react, next)
├── commitlint/    @<escopo>/commitlint-config
├── lint-staged/   @<escopo>/lint-staged-config
├── husky/         hooks pre-commit e commit-msg
├── vitest/        @<escopo>/vitest-config       (presets base, node, react)
└── playwright/    @<escopo>/playwright-config
```

Mais: `eslint.config.mjs`, `prettier.config.mjs`, `commitlint.config.mjs` e `lint-staged.config.mjs` na raiz reexportando os pacotes, `.nvmrc`, tarefas no `turbo.json`, `.github/workflows/ci.yml` e uma seção `## Qualidade` no README do projeto.

O escopo é o nome do `package.json` da raiz. A skill troca o `__SCOPE__` dos templates sozinha.

## O que instala

| Pacote | Libs |
| --- | --- |
| prettier | `prettier` |
| typescript | `typescript` **6.0.3** (fixado: o `typescript-eslint` ainda exige versão abaixo de 6.1) |
| eslint | `eslint` 10, `@eslint/js`, `typescript-eslint`, `eslint-config-next`, `eslint-config-prettier`, `eslint-plugin-react-hooks`, `eslint-plugin-simple-import-sort`, `globals` |
| commitlint | `@commitlint/cli`, `@commitlint/config-conventional` |
| lint-staged | `lint-staged` |
| husky | `husky` 9 |
| vitest | `vitest` 5, `@vitest/coverage-v8`, `@vitejs/plugin-react`, `vite`, `jsdom`, `@testing-library/react`, `@testing-library/dom` |
| playwright | peer dependency de `@playwright/test` (o pacote e os browsers entram no app que tiver e2e) |

## Como funciona

1. **Pré-checagem** (`detect`): working tree limpo, git, workspace `config/*` registrado, gerenciador de pacotes e arquivos que já existem.
2. **Branch** `feature/quality-config`: a partir da `develop` se o repo usa gitflow; senão, a partir da branch atual (a skill pergunta antes de criar `develop`).
3. **Nove passos, um commit cada**, nesta ordem: `prettier` → `typescript` → `eslint` → `commitlint` → `lint-staged` → `husky` → `vitest` → `playwright` → `ci`. Em cada passo o script aplica os templates, você instala as dependências e o script formata e valida antes do commit.
4. **Validação final:** instalação limpa, `format:check` e `turbo run lint check-types test build`.
5. **Fechar a feature** (merge na `develop` ou PR), só com o seu ok. Nada de push sem pedido.

Arquivos que já existem e são diferentes dos templates não são sobrescritos: o script para e mostra a diferença.

## Quando usar

- "Configura a qualidade no turborepo."
- "Cria os pacotes de config compartilhados."
- "Husky e commitlint no monorepo."

Ou chame direto: `/turborepo-quality-setup`.

## Requisitos

- Monorepo Turborepo com `config/*` registrado nos workspaces. Começando do `create-turbo`? Rode antes a skill [`turborepo-setup`](https://github.com/claudiosoaresdev/turborepo-setup).
- Node.js 20+ e git. git-flow é opcional.
- npm, pnpm, yarn ou bun.

## Instalação

A skill fica em [`skills/turborepo-quality-setup/`](skills/turborepo-quality-setup). Escolha o jeito que combina com o seu agente.

### Claude Code: como plugin (recomendado)

Dentro do Claude Code:

```text
/plugin marketplace add claudiosoaresdev/turborepo-quality-setup
/plugin install turborepo-quality-setup@turborepo-quality-setup
```

Para atualizar depois: `/plugin marketplace update turborepo-quality-setup`.

### Qualquer agente: com o CLI `skills`

O [CLI `skills`](https://github.com/vercel-labs/skills) copia a skill para a pasta certa de cada agente:

```bash
npx skills add claudiosoaresdev/turborepo-quality-setup                    # pergunta em quais agentes instalar
npx skills add claudiosoaresdev/turborepo-quality-setup -g -a claude-code  # global, só no Claude Code
npx skills add claudiosoaresdev/turborepo-quality-setup -g -a codex        # global, só no Codex
npx skills add claudiosoaresdev/turborepo-quality-setup -g -a antigravity  # global, só no Antigravity
```

### Manual (clone e copie a pasta)

```bash
git clone https://github.com/claudiosoaresdev/turborepo-quality-setup.git
```

Depois copie (ou crie um link simbólico de) `skills/turborepo-quality-setup` para a pasta de skills do agente:

| Agente | Global (todos os projetos) | Só no projeto |
| --- | --- | --- |
| Claude Code | `~/.claude/skills/turborepo-quality-setup/` | `.claude/skills/turborepo-quality-setup/` |
| Codex | `~/.codex/skills/turborepo-quality-setup/` | `.agents/skills/turborepo-quality-setup/` |
| Antigravity | `~/.gemini/config/skills/turborepo-quality-setup/` | `.agents/skills/turborepo-quality-setup/` |

Exemplo para o Claude Code, com link simbólico (um `git pull` no clone atualiza a skill):

```bash
ln -s "$(pwd)/turborepo-quality-setup/skills/turborepo-quality-setup" ~/.claude/skills/turborepo-quality-setup
```

As pastas do Codex e do Antigravity mudaram entre versões. Se a skill não aparecer, confira a documentação do [Codex](https://developers.openai.com/codex/skills) e do [Antigravity](https://antigravity.google/docs/skills).

### claude.ai (web e app)

Compacte a pasta `skills/turborepo-quality-setup` em `.zip` e envie em **Configurações → Capabilities → Skills**. Scripts que rodam no seu terminal só funcionam em agentes com acesso ao seu computador (Claude Code, Codex, Antigravity).

Depois de instalar, abra uma sessão nova para o agente carregar a skill.

## Estrutura

```
skills/turborepo-quality-setup/
├── SKILL.md                    # passo a passo
├── scripts/quality-setup.mjs   # detect, apply <passo>, finish <passo>
└── templates/
    ├── config/                 # os oito pacotes, com __SCOPE__ no lugar do escopo
    ├── root/                   # configs da raiz, .nvmrc e workflow de CI
    └── readme-section.md       # seção ## Qualidade do README
```

## Decisões

| Ponto | Motivo |
| --- | --- |
| TypeScript 6.0.3 | O `typescript-eslint` e o `eslint-config-next` exigem `<6.1.0`; o TypeScript 7 nativo quebra o lint. A pin sai quando os dois aceitarem o 7 |
| ESLint 10 | Acha a config a partir do diretório de cada arquivo, então o lint-staged na raiz usa o `eslint.config.mjs` de cada app, sem flag |
| Prettier separado do ESLint | `eslint-config-prettier` desliga as regras de estilo e o Prettier formata. Sem `eslint-plugin-prettier`: lint mais rápido e a mesma política da `nextjs-quality-setup` |
| Tarefa `transit` no turbo | Padrão do guia de Vitest do Turborepo, para cache correto entre pacotes |
| CI só com qualidade | O job de e2e depende de um app web: acrescente quando existir |

## Testes

- **Unitários** (`tests/quality-setup.test.mjs`): `detect`, `apply` de cada pacote, troca do escopo e a recusa (código 2) quando um arquivo existente é diferente.
- **Ponta a ponta** (`tests/e2e.sh`): cria um monorepo com o `create-turbo`, roda os 9 passos com install, `finish` e commit, prova que o hook rejeita mensagem fora do padrão, faz `npm ci` limpo e roda `format:check` e `turbo run lint check-types test build`. Roda no CI a cada push.

## Skills relacionadas

- [`turborepo-setup`](https://github.com/claudiosoaresdev/turborepo-setup): limpa o starter do `create-turbo` e cria `config/`. Rode antes desta.
- [`nextjs-quality-setup`](https://github.com/claudiosoaresdev/nextjs-quality-setup): a mesma ideia para um projeto Next.js fora de monorepo.

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md). Mudanças ficam registradas no [CHANGELOG.md](CHANGELOG.md).

## Licença

[MIT](LICENSE) © Claudio Soares
