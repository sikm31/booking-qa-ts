import { Page } from 'playwright';

/**
 * Базовый Page Object. В Java страница бралась из ThreadLocal (PageHolder),
 * здесь её передают в конструктор из src/hooks/ui.hooks.ts.
 * Mocha в параллельном режиме запускает файлы в отдельных процессах,
 * а у каждого теста свой BrowserContext, поэтому общего состояния нет.
 */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}
}
