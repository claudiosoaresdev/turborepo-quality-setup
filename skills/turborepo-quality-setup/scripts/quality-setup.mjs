#!/usr/bin/env node
// Cria os pacotes de qualidade (config/*) de um monorepo Turborepo, um passo por vez.
//
//   node quality-setup.mjs detect                     -> JSON com escopo, gerenciador, conflitos
//   node quality-setup.mjs apply <passo> [--force]    -> escreve os arquivos do passo
//   node quality-setup.mjs finish <passo>             -> formata o que foi tocado e valida o passo
//
// Rode sempre da raiz do repo. Passos, na ordem: prettier typescript eslint
// commitlint lint-staged husky vitest playwright ci
import { execSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const TPL = join(SKILL_DIR, 'templates')
const ROOT = process.cwd()
const STATE_DIR = join(ROOT, '.git', 'quality-setup')

const STEPS = [
  'prettier',
  'typescript',
  'eslint',
  'commitlint',
  'lint-staged',
  'husky',
  'vitest',
  'playwright',
  'ci',
]

const COMMITS = {
  prettier: [
    'build(config): pacote compartilhado de prettier',
    'Adiciona __SCOPE__/prettier-config, prettier.config.mjs e .prettierignore\nna raiz, scripts format e format:check e fixa o prettier em 3.10.1.',
  ],
  typescript: [
    'build(config): pacote compartilhado de typescript',
    'Adiciona __SCOPE__/typescript-config com os presets base, node, library,\nreact-library e nextjs. Fixa o typescript da raiz em 6.0.3: o\ntypescript-eslint ainda exige typescript abaixo de 6.1.',
  ],
  eslint: [
    'build(config): pacote compartilhado de eslint',
    'Adiciona __SCOPE__/eslint-config com os presets base, react e next\n(flat config, typescript-eslint, prettier e ordem de imports), o\neslint.config.mjs da raiz e o lint do pacote de prettier.',
  ],
  commitlint: [
    'build(config): pacote compartilhado de commitlint',
    'Adiciona __SCOPE__/commitlint-config (conventional commits com tipos e\ncasos fixos), o commitlint.config.mjs da raiz e o commitizen no script\ncommit.',
  ],
  'lint-staged': [
    'build(config): pacote compartilhado de lint-staged',
    'Adiciona __SCOPE__/lint-staged-config e o lint-staged.config.mjs da raiz:\nprettier e eslint só nos arquivos staged, com a config resolvida a partir\ndo diretório de cada arquivo.',
  ],
  husky: [
    'build(config): hooks de git com husky',
    'Adiciona os hooks em config/husky (pre-commit roda o lint-staged e\ncommit-msg roda o commitlint) e o prepare que aponta o husky para essa\npasta.',
  ],
  vitest: [
    'build(config): pacote compartilhado de vitest',
    'Adiciona __SCOPE__/vitest-config com os presets node e react (jsdom e\ncleanup do Testing Library), cobertura v8 e as tarefas test, test:cov e\ntest:watch no turbo, com a tarefa transit para cache entre pacotes.',
  ],
  playwright: [
    'build(config): pacote compartilhado de playwright',
    'Adiciona __SCOPE__/playwright-config com createPlaywrightConfig (porta,\ncomando do servidor e serviços dependentes por app) e a tarefa test:e2e\nno turbo, sem cache.',
  ],
  ci: [
    'ci: pipeline de qualidade e tarefas do turbo',
    'Adiciona o workflow de CI (format:check, lint, check-types, test e\nbuild), o .nvmrc com o node 24, as tarefas lint e check-types no padrão\ntransit e a seção de qualidade no README.',
  ],
}

// ---------------------------------------------------------------- utilidades
// escritas ficam pendentes e só vão para o disco se nenhum arquivo bloquear
const pending = new Map() // caminho -> { content, mode } | null (apagar)
const readText = (p) =>
  pending.has(p) ? pending.get(p)?.content : readFileSync(join(ROOT, p), 'utf8')
const readJSON = (p) => JSON.parse(readText(p))
const stage = (p, content, mode) => {
  pending.set(p, content === null ? null : { content, mode })
  touched.add(p)
}
const writeJSON = (p, data) => stage(p, JSON.stringify(data, null, 2) + '\n')
function flush() {
  for (const [p, v] of pending) {
    const abs = join(ROOT, p)
    if (v === null) {
      rmSync(abs, { force: true })
      continue
    }
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, v.content)
    if (v.mode) chmodSync(abs, v.mode)
  }
}
const sortKeys = (obj) =>
  Object.fromEntries(
    Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)),
  )
const die = (msg) => {
  console.error(`ERRO: ${msg}`)
  process.exit(1)
}

function detect() {
  if (!existsSync(join(ROOT, 'package.json'))) die('package.json não encontrado — rode na raiz do repo')
  if (existsSync(join(ROOT, 'turbo.jsonc')) && !existsSync(join(ROOT, 'turbo.json')))
    die('turbo.jsonc não é suportado pelo script: edite as tarefas à mão')
  if (!existsSync(join(ROOT, 'turbo.json'))) die('turbo.json não encontrado — não é um Turborepo')
  const pkg = readJSON('package.json')
  const scope = pkg.name?.startsWith('@')
    ? pkg.name.split('/')[0]
    : `@${pkg.name}`
  let pm =
    (pkg.packageManager || '').split('@')[0] ||
    pkg.devEngines?.packageManager?.name ||
    ''
  if (!pm) {
    if (existsSync(join(ROOT, 'pnpm-lock.yaml'))) pm = 'pnpm'
    else if (existsSync(join(ROOT, 'yarn.lock'))) pm = 'yarn'
    else if (existsSync(join(ROOT, 'bun.lock')) || existsSync(join(ROOT, 'bun.lockb'))) pm = 'bun'
    else pm = 'npm'
  }
  const workspaces = Array.isArray(pkg.workspaces)
    ? pkg.workspaces
    : pkg.workspaces?.packages || []
  const pnpmWs = existsSync(join(ROOT, 'pnpm-workspace.yaml'))
    ? readFileSync(join(ROOT, 'pnpm-workspace.yaml'), 'utf8')
    : ''
  const hasConfigWs =
    workspaces.includes('config/*') || /config\/\*/.test(pnpmWs)
  const conflicts = []
  for (const f of [
    'eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', '.eslintrc', '.eslintrc.js', '.eslintrc.json',
    '.prettierrc', '.prettierrc.json', '.prettierrc.js', 'prettier.config.js', 'prettier.config.mjs',
    'commitlint.config.js', 'commitlint.config.mjs', '.commitlintrc', '.commitlintrc.json',
    'lint-staged.config.js', 'lint-staged.config.mjs', '.lintstagedrc', '.husky',
    '.github/workflows/ci.yml',
  ]) if (existsSync(join(ROOT, f))) conflicts.push(f)
  for (const d of ['eslint', 'prettier', 'typescript', 'commitlint', 'lint-staged', 'husky', 'vitest', 'playwright'])
    if (existsSync(join(ROOT, 'config', d))) conflicts.push(`config/${d}`)
  for (const d of ['packages/eslint-config', 'packages/typescript-config'])
    if (existsSync(join(ROOT, d))) conflicts.push(d)
  const isGit = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: ROOT }).status === 0
  return {
    scope,
    packageManager: pm,
    depSpec: pm === 'pnpm' ? 'workspace:*' : '*',
    hasConfigWorkspace: hasConfigWs,
    rootTypescript: pkg.devDependencies?.typescript || null,
    isGitRepo: isGit,
    conflicts,
  }
}

const touched = new Set()
let ctx

function tpl(rel) {
  return readFileSync(join(TPL, rel), 'utf8').replaceAll('__SCOPE__', ctx.scope)
}

/** Copia template -> destino. Conteúdo igual: pula. Diferente: exige --force. */
function put(src, dst = src.replace(/^root\//, ''), content = tpl(src), mode) {
  const abs = join(ROOT, dst)
  if (existsSync(abs)) {
    const cur = readFileSync(abs, 'utf8')
    if (cur === content) return
    if (!force) {
      blocked.push(dst)
      return
    }
  }
  stage(dst, content, mode)
}
const blocked = []

function copyPackage(name, { stripScripts = false } = {}) {
  const files = execSync(`find . -type f`, { cwd: join(TPL, 'config', name) })
    .toString()
    .trim()
    .split('\n')
    .map((f) => f.replace(/^\.\//, ''))
  for (const f of files) {
    const src = `config/${name}/${f}`
    let content = tpl(src)
    if (stripScripts && f === 'package.json') {
      const p = JSON.parse(content)
      delete p.scripts
      content = JSON.stringify(p, null, 2) + '\n'
    }
    put(src, src, content, name === 'husky' ? 0o755 : undefined)
  }
}

/** Define script; se não existir, entra logo depois de `after` (ou no fim). */
function setScript(pkg, key, value, after) {
  if (pkg.scripts?.[key] !== undefined) {
    pkg.scripts[key] = value
    return
  }
  const out = {}
  let placed = false
  for (const [k, v] of Object.entries(pkg.scripts || {})) {
    out[k] = v
    if (k === after) {
      out[key] = value
      placed = true
    }
  }
  if (!placed) out[key] = value
  pkg.scripts = out
}

function devDeps(pkg, deps) {
  pkg.devDependencies = sortKeys({ ...(pkg.devDependencies || {}), ...deps })
}

const internal = (n) => ({ [`${ctx.scope}/${n}`]: ctx.depSpec })

function editTurbo(fn) {
  const t = readJSON('turbo.json')
  t.tasks = t.tasks || {}
  fn(t)
  writeJSON('turbo.json', t)
}

// --------------------------------------------------------------------- passos
const apply = {
  prettier() {
    copyPackage('prettier', { stripScripts: true })
    put('root/prettier.config.mjs')
    put('root/.prettierignore')
    if (existsSync(join(ROOT, 'config/.gitkeep'))) stage('config/.gitkeep', null)
    const pkg = readJSON('package.json')
    setScript(pkg, 'format', 'prettier . --write')
    setScript(pkg, 'format:check', 'prettier . --check', 'format')
    devDeps(pkg, { ...internal('prettier-config'), prettier: '3.10.1' })
    writeJSON('package.json', pkg)
  },
  typescript() {
    copyPackage('typescript')
    const pkg = readJSON('package.json')
    if (pkg.devDependencies?.typescript && pkg.devDependencies.typescript !== '6.0.3')
      console.log(`AVISO: typescript da raiz ${pkg.devDependencies.typescript} -> 6.0.3 (typescript-eslint exige < 6.1)`)
    devDeps(pkg, { typescript: '6.0.3' })
    writeJSON('package.json', pkg)
  },
  eslint() {
    copyPackage('eslint')
    put('root/eslint.config.mjs')
    // o pacote de prettier ganha o lint agora que o eslint existe
    const pp = 'config/prettier/package.json'
    const cur = readJSON(pp)
    if (!cur.scripts) stage(pp, tpl(pp))
    const pkg = readJSON('package.json')
    setScript(pkg, 'lint', 'turbo run lint', 'dev')
    devDeps(pkg, { ...internal('eslint-config'), eslint: '^10.0.0' })
    writeJSON('package.json', pkg)
  },
  commitlint() {
    copyPackage('commitlint')
    put('root/commitlint.config.mjs')
    const pkg = readJSON('package.json')
    setScript(pkg, 'commit', 'cz')
    devDeps(pkg, {
      ...internal('commitlint-config'),
      '@commitlint/cli': '^21.2.4',
      commitizen: '^4.3.2',
      'cz-conventional-changelog': '^3.3.0',
    })
    pkg.config = { ...(pkg.config || {}), commitizen: { path: 'cz-conventional-changelog' } }
    writeJSON('package.json', pkg)
  },
  'lint-staged'() {
    copyPackage('lint-staged')
    put('root/lint-staged.config.mjs')
    const pkg = readJSON('package.json')
    devDeps(pkg, { ...internal('lint-staged-config'), 'lint-staged': '^17.6.1' })
    writeJSON('package.json', pkg)
  },
  husky() {
    if (!ctx.isGitRepo) die('não é repositório git: rode `git init` antes do passo husky')
    copyPackage('husky')
    const pkg = readJSON('package.json')
    setScript(pkg, 'prepare', 'husky config/husky')
    devDeps(pkg, { husky: '^9.1.7' })
    writeJSON('package.json', pkg)
  },
  vitest() {
    copyPackage('vitest')
    editTurbo((t) => {
      if (!t.tasks.transit) t.tasks = { transit: { dependsOn: ['^transit'] }, ...t.tasks }
      t.tasks.test = { dependsOn: ['^build', 'transit'], outputs: [] }
      t.tasks['test:cov'] = { dependsOn: ['^build', 'transit'], outputs: ['coverage/**'] }
      t.tasks['test:watch'] = { cache: false, persistent: true }
    })
    const pkg = readJSON('package.json')
    setScript(pkg, 'test', 'turbo run test', 'check-types')
    setScript(pkg, 'test:cov', 'turbo run test:cov', 'test')
    // npm 11 avisa de install scripts não revisados; o fsevents (via vite) fica bloqueado
    if (ctx.packageManager === 'npm') pkg.allowScripts = { ...(pkg.allowScripts || {}), fsevents: false }
    writeJSON('package.json', pkg)
  },
  playwright() {
    copyPackage('playwright')
    editTurbo((t) => {
      t.tasks['test:e2e'] = { dependsOn: ['^build'], cache: false }
    })
    const pkg = readJSON('package.json')
    setScript(pkg, 'test:e2e', 'turbo run test:e2e', 'test:cov')
    writeJSON('package.json', pkg)
  },
  ci() {
    put('root/.nvmrc')
    put('root/.github/workflows/ci.yml')
    editTurbo((t) => {
      if (!t.tasks.transit) t.tasks = { transit: { dependsOn: ['^transit'] }, ...t.tasks }
      t.tasks.lint = { ...(t.tasks.lint || {}), dependsOn: ['^build', 'transit'] }
      t.tasks['check-types'] = { ...(t.tasks['check-types'] || {}), dependsOn: ['^build', 'transit'] }
    })
    const readme = join(ROOT, 'README.md')
    const cur = existsSync(readme) ? readFileSync(readme, 'utf8') : `# ${readJSON('package.json').name}\n`
    if (!cur.includes('## Qualidade')) {
      stage('README.md', cur.replace(/\s*$/, '\n\n') + tpl('readme-section.md'))
    }
  },
}

// ------------------------------------------------------------------ validação
const bin = (name) => join(ROOT, 'node_modules', '.bin', name)
function run(label, cmd, { expectFail = false } = {}) {
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, encoding: 'utf8' })
  const ok = expectFail ? r.status !== 0 : r.status === 0
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}`)
  if (!ok) console.log((r.stdout + r.stderr).split('\n').slice(-25).join('\n'))
  return ok
}

function finish(step) {
  const list = existsSync(join(STATE_DIR, 'touched'))
    ? readFileSync(join(STATE_DIR, 'touched'), 'utf8').split('\n').filter((f) => f && existsSync(join(ROOT, f)))
    : []
  if (!existsSync(bin('prettier'))) die('prettier não instalado — rode o install do gerenciador antes do finish')
  if (list.length) spawnSync(bin('prettier'), ['--write', '--ignore-unknown', ...list], { cwd: ROOT })
  const results = []
  results.push(run('prettier . --check', `"${bin('prettier')}" . --check`))
  const idx = STEPS.indexOf(step)
  if (step === 'typescript') {
    for (const c of ['base', 'node', 'library', 'react-library', 'nextjs']) {
      const tmp = join(ROOT, `tsconfig.quality-check.json`)
      writeFileSync(tmp, JSON.stringify({ extends: `./config/typescript/${c}.json`, files: [] }))
      results.push(run(`tsconfig ${c}.json`, `"${bin('tsc')}" -p tsconfig.quality-check.json --showConfig`))
      rmSync(tmp)
    }
    results.push(run('tsc 6.0.3', `"${bin('tsc')}" -v | grep -q 6.0.3`))
  }
  if (idx >= STEPS.indexOf('eslint')) {
    results.push(run('eslint . (raiz)', `"${bin('eslint')}" .`))
    results.push(run('turbo run lint', `"${bin('turbo')}" run lint --output-logs=errors-only`))
  }
  if (step === 'eslint') {
    for (const c of ['base', 'react'])
      results.push(run(`preset eslint ${c}`, `node -e "import('./config/eslint/${c}.mjs')"`))
    console.log('INFO preset next não é carregado aqui: precisa do pacote next, que vem do app Next')
  }
  if (step === 'commitlint') {
    results.push(run('commitlint aceita convencional', `echo "build(config): mensagem valida" | "${bin('commitlint')}"`))
    results.push(run('commitlint rejeita fora do padrão', `echo "Mensagem Errada." | "${bin('commitlint')}"`, { expectFail: true }))
  }
  if (step === 'husky') {
    const hp = spawnSync('git', ['config', 'core.hooksPath'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim()
    console.log(`${hp === 'config/husky/_' ? 'OK  ' : 'FAIL'} core.hooksPath = ${hp || '(vazio)'}`)
    results.push(hp === 'config/husky/_')
  }
  if (step === 'vitest') {
    const dir = join(ROOT, 'config/vitest/.quality-check')
    mkdirSync(join(dir, 'src'), { recursive: true })
    writeFileSync(join(dir, 'vitest.config.mjs'), "export { default } from '../node.mjs'\n")
    writeFileSync(join(dir, 'src/a.spec.ts'), "import { expect, it } from 'vitest'\n\nit('soma', () => {\n  expect(1 + 1).toBe(2)\n})\n")
    results.push(run('vitest preset node roda um spec', `cd config/vitest/.quality-check && "${bin('vitest')}" run`))
    rmSync(dir, { recursive: true, force: true })
    for (const c of ['node', 'react'])
      results.push(run(`preset vitest ${c}`, `node -e "import('./config/vitest/${c}.mjs')"`))
  }
  if (step === 'ci') {
    results.push(run('turbo run lint check-types test build', `"${bin('turbo')}" run lint check-types test build --output-logs=errors-only`))
  }
  const failed = results.filter((r) => !r).length
  console.log(failed ? `\n${failed} verificação(ões) falharam — não commite.` : `\nTudo certo. Commit: git add -A && git commit -F .git/quality-setup/COMMIT_MSG`)
  process.exit(failed ? 1 : 0)
}

// ---------------------------------------------------------------------- main
const [cmd, step] = process.argv.slice(2)
const force = process.argv.includes('--force')

if (cmd === 'detect') {
  console.log(JSON.stringify(detect(), null, 2))
} else if (cmd === 'apply') {
  if (!STEPS.includes(step)) die(`passo inválido. Use: ${STEPS.join(', ')}`)
  ctx = detect()
  if (!ctx.hasConfigWorkspace) die('config/* não está nos workspaces — registre antes (ver turborepo-setup)')
  apply[step]()
  if (blocked.length) {
    console.error(`ERRO: arquivos já existem com conteúdo diferente (nada foi sobrescrito):\n  ${blocked.join('\n  ')}\nCompare com os templates e rode de novo com --force se o usuário aprovar.`)
    process.exit(2)
  }
  flush()
  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(join(STATE_DIR, 'touched'), [...touched].join('\n') + '\n')
  const [subject, body] = COMMITS[step]
  writeFileSync(join(STATE_DIR, 'COMMIT_MSG'), `${subject}\n\n${body.replaceAll('__SCOPE__', ctx.scope)}\n`)
  console.log(`Passo ${step} aplicado (${ctx.scope}, ${ctx.packageManager}). Arquivos:\n  ${[...touched].join('\n  ')}`)
  console.log(`Próximo: install do ${ctx.packageManager} e depois: node <skill>/scripts/quality-setup.mjs finish ${step}`)
} else if (cmd === 'finish') {
  if (!STEPS.includes(step)) die(`passo inválido. Use: ${STEPS.join(', ')}`)
  finish(step)
} else {
  console.log(`Uso: node quality-setup.mjs detect | apply <passo> [--force] | finish <passo>\nPassos: ${STEPS.join(' ')}`)
}
