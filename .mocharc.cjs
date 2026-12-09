// Общие настройки Mocha для API-, mock- и async-тестов.
// TypeScript компилируется на лету через tsx (require работает и в --parallel воркерах).
// Файлы тестов передаются в npm-скриптах.
module.exports = {
  require: ['tsx/cjs'],
  extension: ['ts'],
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  // allure-mocha + spec в консоль + JUnit XML. Настройки — в самом файле репортера:
  // объект reporterOptions в этом конфиге Mocha 11.8 не принимает (см. комментарий там)
  reporter: 'src/core/allure-reporter.cjs',
};
