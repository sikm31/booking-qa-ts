// Общие настройки Mocha для API- и mock-тестов.
// TypeScript компилируется на лету через tsx (require работает и в --parallel воркерах).
// Файлы тестов передаются в npm-скриптах.
module.exports = {
  require: ['tsx/cjs'],
  extension: ['ts'],
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: 'allure-mocha',
  reporterOptions: {
    resultsDir: 'allure-results',
    // allure-mocha пишет результаты Allure, а дополнительные репортеры:
    //  - spec выводит привычный лог в консоль;
    //  - mocha-junit-reporter пишет JUnit XML для виджета тестов в GitLab MR и отчёта в GitHub PR.
    //    [hash] в имени: у каждого запуска Mocha свой файл (test:smoke запускает Mocha дважды).
    extraReporters: [
      'spec',
      [
        'mocha-junit-reporter',
        {
          mochaFile: 'reports/junit/[hash].xml',
          testsuitesTitle: 'booking-qa-ts',
          rootSuiteTitle: 'booking-qa-ts',
          suiteTitleSeparatedBy: ' › ',
        },
      ],
    ],
  },
};
