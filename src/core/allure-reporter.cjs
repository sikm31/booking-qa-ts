// Репортер Mocha: allure-mocha с настройками, заданными здесь, а не в reporterOptions .mocharc.
//
// Зачем: Mocha 11.8 прогоняет reporterOptions из конфига через разбор CLI-формата "key=value".
// Объект (а extraReporters с опциями — это объект) ломает этот разбор, и Mocha молча
// завершается с кодом 0, не запустив ни одного теста. Поэтому настройки передаются
// репортеру напрямую.
const path = require('node:path');
const AllureMochaReporter = require('allure-mocha');

const OPTIONS = {
  resultsDir: process.env.ALLURE_RESULTS_DIR ?? 'allure-results',
  // Дополнительные репортеры работают в основном процессе (и при --parallel тоже):
  //  - spec выводит привычный лог в консоль;
  //  - xunit (встроен в Mocha) пишет JUnit XML для виджета тестов в GitLab MR и отчёта в GitHub PR.
  //    mocha-junit-reporter не подходит: в режиме --parallel он падает на сериализованных suite.
  //    У каждого запуска Mocha свой файл: test:smoke и test:regression запускают Mocha дважды.
  extraReporters: [
    'spec',
    ['xunit', { output: path.join('reports', 'junit', `mocha-${Date.now()}-${process.pid}.xml`), suiteName: 'booking-qa-ts' }],
  ],
};

class AllureReporter extends AllureMochaReporter {
  constructor(runner, opts, isInWorker) {
    // Меняем сам объект opts, а не копию: allure-mocha в режиме --parallel
    // дописывает в opts.require свой файл для воркеров
    opts.reporterOptions = { ...OPTIONS, ...opts.reporterOptions };
    opts.reporterOption = opts.reporterOptions;
    super(runner, opts, isInWorker);
  }
}

module.exports = AllureReporter;
