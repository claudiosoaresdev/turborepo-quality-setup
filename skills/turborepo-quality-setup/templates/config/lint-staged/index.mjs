/**
 * Roda a partir da raiz do repo. O ESLint 10 resolve a config a partir do
 * diretório de cada arquivo, então cada app usa o seu eslint.config.mjs.
 *
 * @type {import('lint-staged').Configuration}
 */
const config = {
  '*.{js,jsx,ts,tsx,mjs,cjs}': [
    'prettier --write',
    'eslint --fix --no-warn-ignored',
  ],
  '*.{json,md,yml,yaml,css,scss}': ['prettier --write'],
}

export default config
