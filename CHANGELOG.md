# Changelog

Todas as mudanças relevantes deste projeto são registradas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [1.1.0] - 2026-12-13

### Added

- Testes unitários do `quality-setup.mjs` e teste ponta a ponta (`create-turbo` → 9 passos → validação) no CI.

### Changed

- ESLint 10 (sem a flag `v10_config_lookup_from_file`) e sem `eslint-plugin-prettier`: o Prettier formata e o `eslint-config-prettier` desliga as regras de estilo, a mesma política da `nextjs-quality-setup`.
- Branch `feature/quality-config` a partir da `develop` só se o repo usa gitflow; senão, a partir da branch atual. A skill não cria `develop` sem perguntar.

## [1.0.0] - 2026-12-13

### Added

- Primeira versão pública. Antes se chamava `claudiosoaresdev-turborepo-quality-setup` (uso pessoal).
- Script `quality-setup.mjs` com os comandos `detect`, `apply` e `finish`.
- Templates dos pacotes `config/{prettier,typescript,eslint,commitlint,lint-staged,husky,vitest,playwright}` e das configs da raiz.
- Workflow de CI e seção `## Qualidade` para o README do projeto.
- Manifests de plugin e marketplace do Claude Code (`.claude-plugin/`).
- README com instalação no Claude Code, Codex, Antigravity e claude.ai.
- Validação automática da skill no GitHub Actions.

[Unreleased]: https://github.com/claudiosoaresdev/turborepo-quality-setup/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/claudiosoaresdev/turborepo-quality-setup/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/claudiosoaresdev/turborepo-quality-setup/releases/tag/v1.0.0
