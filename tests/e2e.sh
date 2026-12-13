#!/usr/bin/env bash
# Ponta a ponta: create-turbo → limpeza mínima → os 9 passos da skill → validação final.
# Precisa de rede (npm). Uso: bash tests/e2e.sh [pasta-de-trabalho]
set -euo pipefail

here=$(cd "$(dirname "$0")/.." && pwd)
work="${1:-$(mktemp -d)}"
Q() { node "$here/skills/turborepo-quality-setup/scripts/quality-setup.mjs" "$@"; }
G=(git -c user.name=ci -c user.email=ci@example.com)

mkdir -p "$work" && cd "$work"
npx --yes create-turbo@latest app -m npm --skip-install >/dev/null
cd app
# no CI, sem identidade git, o create-turbo pode não criar o repositório
[ -d .git ] || git init -q -b main

# limpeza mínima (o que a skill turborepo-setup faz): sem exemplos, com config/*
rm -rf apps/* packages/*
mkdir -p config && touch apps/.gitkeep packages/.gitkeep config/.gitkeep
node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("package.json"));p.workspaces=["apps/*","packages/*","config/*"];fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
rm -f package-lock.json
npm install --no-audit --no-fund >/dev/null
"${G[@]}" add -A && "${G[@]}" commit -qm "chore: clean monorepo"
"${G[@]}" checkout -qb feature/quality-config

Q detect
for step in prettier typescript eslint commitlint lint-staged husky vitest playwright ci; do
  echo "::group::$step"
  Q apply "$step"
  npm install --no-audit --no-fund >/dev/null
  out=$(Q finish "$step")
  echo "$out"
  echo "::endgroup::"
  if grep -q FAIL <<<"$out"; then echo "passo $step falhou" >&2; exit 1; fi
  "${G[@]}" add -A
  "${G[@]}" commit -q -F .git/quality-setup/COMMIT_MSG
done

# o hook de commit-msg tem de rejeitar mensagem fora do padrão
if "${G[@]}" commit --allow-empty -qm "Mensagem errada." 2>/dev/null; then
  echo "commitlint deveria ter rejeitado a mensagem" >&2; exit 1
fi
[ "$(git rev-list --count HEAD)" -eq 11 ] || { echo "esperava 11 commits, veio $(git rev-list --count HEAD)" >&2; exit 1; }

rm -rf node_modules && npm ci --no-audit --no-fund >/dev/null
npm run format:check
npx turbo run lint check-types test build --force
[ "$(npx tsc -v)" = "Version 6.0.3" ]
grep -q '^v10\.' <<<"$(npx eslint --version)"
echo "e2e ok"
