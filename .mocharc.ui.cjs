// UI-тесты: тот же Mocha, плюс root hooks с браузером Playwright и параллельный запуск.
// Каждый файл тестов выполняется в своём процессе-воркере со своим браузером.
const base = require('./.mocharc.cjs');

module.exports = {
  ...base,
  require: [...base.require, 'src/hooks/ui.hooks.ts'],
  spec: ['tests/ui/**/*.test.ts'],
  timeout: 60_000,
  parallel: true,
  jobs: Number(process.env.THREADS ?? 4),
};
