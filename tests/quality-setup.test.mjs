import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const SCRIPT = new URL("../skills/turborepo-quality-setup/scripts/quality-setup.mjs", import.meta.url).pathname;

function monorepo(pkg = {}, files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "quality-"));
  const all = {
    "package.json": JSON.stringify({ name: "acme", private: true, packageManager: "npm@11.0.0", workspaces: ["apps/*", "packages/*", "config/*"], ...pkg }, null, 2),
    "turbo.json": JSON.stringify({ $schema: "https://turborepo.com/schema.json", tasks: { build: { dependsOn: ["^build"] } } }, null, 2),
    "config/.gitkeep": "",
    ...files,
  };
  for (const [name, content] of Object.entries(all)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  spawnSync("git", ["init", "-q", dir]);
  return dir;
}
const q = (dir, ...a) => spawnSync("node", [SCRIPT, ...a], { cwd: dir, encoding: "utf8" });

test("detect: escopo, gerenciador e workspace config/*", () => {
  const d = JSON.parse(q(monorepo(), "detect").stdout);
  assert.equal(d.scope, "@acme");
  assert.equal(d.packageManager, "npm");
  assert.equal(d.hasConfigWorkspace, true);
  assert.equal(d.isGitRepo, true);
  assert.deepEqual(d.conflicts, []);
});

test("detect: pnpm usa workspace:*", () => {
  const dir = monorepo({ packageManager: "pnpm@10.0.0", workspaces: undefined }, { "pnpm-workspace.yaml": 'packages:\n  - "config/*"\n' });
  const d = JSON.parse(q(dir, "detect").stdout);
  assert.equal(d.packageManager, "pnpm");
  assert.equal(d.depSpec, "workspace:*");
});

test("apply prettier: cria o pacote, troca __SCOPE__ e prepara a mensagem de commit", () => {
  const dir = monorepo();
  const r = q(dir, "apply", "prettier");
  assert.equal(r.status, 0, r.stderr);
  const pkg = JSON.parse(readFileSync(join(dir, "config/prettier/package.json"), "utf8"));
  assert.equal(pkg.name, "@acme/prettier-config");
  assert.ok(existsSync(join(dir, "prettier.config.mjs")));
  assert.ok(!existsSync(join(dir, "config/.gitkeep")), ".gitkeep sai no primeiro passo");
  const root = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  assert.equal(root.scripts["format:check"], "prettier . --check");
  assert.match(readFileSync(join(dir, ".git/quality-setup/COMMIT_MSG"), "utf8"), /^build\(config\): pacote compartilhado de prettier/);
});

test("apply eslint: template sem eslint-plugin-prettier e com ESLint 10", () => {
  const dir = monorepo();
  for (const s of ["prettier", "typescript", "eslint"]) assert.equal(q(dir, "apply", s).status, 0);
  const pkg = readFileSync(join(dir, "config/eslint/package.json"), "utf8");
  assert.doesNotMatch(pkg, /eslint-plugin-prettier/);
  assert.match(readFileSync(join(dir, "package.json"), "utf8"), /"eslint": "\^10/);
  assert.doesNotMatch(readFileSync(join(dir, "config/eslint/base.mjs"), "utf8"), /prettier\/prettier/);
});

test("apply: arquivo existente diferente sai com 2 e não grava nada", () => {
  const dir = monorepo({}, { "prettier.config.mjs": "export default { semi: false }\n" });
  const r = q(dir, "apply", "prettier");
  assert.equal(r.status, 2);
  assert.ok(!existsSync(join(dir, "config/prettier")), "nada pode ter sido gravado");
  assert.equal(readFileSync(join(dir, "prettier.config.mjs"), "utf8"), "export default { semi: false }\n");
});

test("detect: falha fora de um Turborepo", () => {
  const dir = mkdtempSync(join(tmpdir(), "not-turbo-"));
  writeFileSync(join(dir, "package.json"), '{"name":"x"}');
  assert.equal(q(dir, "detect").status, 1);
});
