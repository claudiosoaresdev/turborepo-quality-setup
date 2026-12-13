# Como contribuir

Obrigado pelo interesse em melhorar a skill `turborepo-quality-setup`.

## Reportar um problema

Abra uma [issue](https://github.com/claudiosoaresdev/turborepo-quality-setup/issues/new/choose) com:

- o agente usado (Claude Code, Codex, Antigravity ou outro) e a versão;
- o que você pediu ao agente;
- o que aconteceu e o que você esperava.

## Propor uma mudança

1. Faça um fork e crie uma branch a partir de `main` (`feat/minha-melhoria`).
2. Edite os arquivos em `skills/turborepo-quality-setup/`. O `SKILL.md` é a única fonte de instruções da skill; arquivos de apoio ficam nas subpastas dela.
3. Rode a validação local:

   ```bash
   node .github/scripts/validate.mjs
   ```

4. Registre a mudança em `CHANGELOG.md`, na seção `[Unreleased]`.
5. Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/) nas mensagens (`feat:`, `fix:`, `docs:`).
6. Abra o pull request descrevendo o problema e como você testou a skill num agente.

## Versionamento

O projeto segue [SemVer](https://semver.org/lang/pt-BR/). A versão aparece em três lugares e deve ser igual em todos: `CHANGELOG.md`, `.claude-plugin/plugin.json` (e `marketplace.json`) e o `metadata.version` do `SKILL.md`. Cada release ganha uma tag `vX.Y.Z` e uma release no GitHub.
