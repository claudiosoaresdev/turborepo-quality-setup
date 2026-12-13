#!/usr/bin/env node
// Valida a skill do repositório: frontmatter do SKILL.md, manifests do plugin,
// caminhos citados e sintaxe dos scripts. Sem dependências.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const errors = [];
const fail = (msg) => errors.push(msg);

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const data = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  }
  const version = m[1].match(/^\s+version:\s*"?([^"\n]+)"?/m);
  if (version) data.version = version[1];
  return data;
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const skillsDir = join(root, "skills");
if (!existsSync(skillsDir)) fail("pasta skills/ não existe");
const skills = existsSync(skillsDir)
  ? readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory())
  : [];
if (skills.length === 0) fail("nenhuma skill em skills/");

const plugin = JSON.parse(readFileSync(join(root, ".claude-plugin/plugin.json"), "utf8"));
const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
if (!plugin.name || !plugin.version) fail("plugin.json sem name ou version");
const entry = market.plugins?.find((p) => p.name === plugin.name);
if (!entry) fail("marketplace.json não lista o plugin");
else if (entry.version !== plugin.version) fail("versões diferentes em plugin.json e marketplace.json");

const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
if (!changelog.includes(`## [${plugin.version}]`)) fail(`CHANGELOG.md sem a versão ${plugin.version}`);

for (const name of skills) {
  const dir = join(skillsDir, name);
  const file = join(dir, "SKILL.md");
  if (!existsSync(file)) {
    fail(`${name}: falta SKILL.md`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const fm = frontmatter(text);
  if (!fm) {
    fail(`${name}: SKILL.md sem frontmatter`);
    continue;
  }
  if (fm.name !== name) fail(`${name}: name do frontmatter (${fm.name}) difere da pasta`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name ?? "") || fm.name.length > 64)
    fail(`${name}: name deve ser kebab-case com até 64 caracteres`);
  if (!fm.description) fail(`${name}: falta description`);
  else if (fm.description.length > 1024)
    fail(`${name}: description tem ${fm.description.length} caracteres (máximo 1024)`);
  if (fm.version && fm.version !== plugin.version)
    fail(`${name}: metadata.version (${fm.version}) difere do plugin.json (${plugin.version})`);

  const nested = walk(dir).filter((p) => p !== file && p.endsWith("/SKILL.md"));
  for (const p of nested) fail(`${name}: SKILL.md extra em ${relative(root, p)}`);

  // caminhos citados entre crases que apontam para arquivos da própria skill
  const cited = [...text.matchAll(/`((?:references|scripts|templates|exemplos|assets)\/[^`*<>{}\s]+)`/g)].map((m) => m[1]);
  for (const rel of new Set(cited)) {
    if (!existsSync(join(dir, rel))) fail(`${name}: SKILL.md cita ${rel}, que não existe`);
  }

  for (const p of walk(dir)) {
    try {
      if (p.endsWith(".sh")) execFileSync("bash", ["-n", p], { stdio: "pipe" });
      if (p.endsWith(".mjs") || p.endsWith(".js")) execFileSync("node", ["--check", p], { stdio: "pipe" });
      if (p.endsWith(".json")) JSON.parse(readFileSync(p, "utf8"));
    } catch (error) {
      fail(`${relative(root, p)}: ${String(error.stderr || error.message).trim().split("\n")[0]}`);
    }
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} problema(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`✓ ${skills.length} skill(s) válida(s): ${skills.join(", ")} (v${plugin.version})`);
