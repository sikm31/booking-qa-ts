import * as allure from 'allure-js-commons';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Browser, BrowserContext, chromium, firefox, Page, selectors, webkit } from 'playwright';
import { config } from '../core/config';

/**
 * Root hooks Mocha для UI-тестов — аналог PlaywrightExtension + BrowserManager из Java.
 *
 * - Браузер один на процесс: в режиме --parallel у каждого воркера Mocha свой процесс и свой браузер.
 * - BrowserContext и Page новые на каждый тест: cookies и storage не текут между тестами.
 * - Трейс пишется всегда, а при падении в Allure прикладываются скриншот, URL и trace.zip
 *   (открыть: npx playwright show-trace trace.zip).
 */
let browser: Browser | undefined;
let context: BrowserContext | undefined;
let currentPage: Page | undefined;

/** Текущая страница теста. Вызывается внутри it(), когда хуки уже отработали. */
export function page(): Page {
  if (!currentPage) throw new Error('Страница не создана: UI-тесты запускаются через npm run test:ui');
  return currentPage;
}

const browsers = { chromium, firefox, webkit };

export const mochaHooks = {
  async beforeAll(this: Mocha.Context) {
    // SauceDemo размечен атрибутом data-test, поэтому getByTestId ищет по нему
    selectors.setTestIdAttribute('data-test');
    const name = (process.env.BROWSER_NAME ?? 'chromium') as keyof typeof browsers;
    browser = await browsers[name].launch({
      headless: config.browser.headless,
      channel: name === 'chromium' ? config.browser.channel : undefined,
    });
  },

  async beforeEach(this: Mocha.Context) {
    context = await browser!.newContext({
      baseURL: config.ui.baseUrl,
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
    });
    context.setDefaultTimeout(config.browser.timeoutMs);
    await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
    currentPage = await context.newPage();
  },

  async afterEach(this: Mocha.Context) {
    const failed = this.currentTest?.state === 'failed';
    try {
      if (failed && currentPage) {
        await allure.attachment('URL', currentPage.url(), 'text/plain');
        await allure.attachment('Скриншот', await currentPage.screenshot({ fullPage: true }), 'image/png');
        const tracePath = path.join(os.tmpdir(), `trace-${Date.now()}-${process.pid}.zip`);
        await context!.tracing.stop({ path: tracePath });
        await allure.attachment('Playwright trace', fs.readFileSync(tracePath), 'application/zip');
        fs.rmSync(tracePath, { force: true });
      } else {
        await context?.tracing.stop();
      }
    } finally {
      await context?.close();
      context = undefined;
      currentPage = undefined;
    }
  },

  async afterAll() {
    await browser?.close();
  },
};
