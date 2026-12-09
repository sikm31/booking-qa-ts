import { expect } from 'chai';
import { config } from '../../src/core/config';
import { meta } from '../../src/core/report';
import { readCsv } from '../../src/data/csv';
import { page } from '../../src/hooks/ui.hooks';
import { LoginPage } from '../../src/pages/login.page';

type LoginCase = { username: string; password: string; expectedError: string };

describe('Авторизация @ui', () => {
  it('Успешный вход стандартным пользователем @smoke', async () => {
    await meta('Магазин', 'Авторизация', 'blocker');

    const login = await new LoginPage(page()).open();
    const inventory = await login.loginAs(config.ui.user, config.ui.password);

    await page().waitForURL('**/inventory.html');
    expect(page().url()).to.equal(`${config.ui.baseUrl}/inventory.html`);
    expect(await inventory.title.textContent()).to.equal('Products');
  });

  // Data-driven: по одному it() на строку CSV — аналог @ParameterizedTest + @CsvFileSource
  for (const [i, c] of readCsv<LoginCase>('tests/data/login_negative.csv').entries()) {
    it(`[${i + 1}] Вход с невалидными данными: user='${c.username}' → ошибка @regression`, async () => {
      await meta('Магазин', 'Авторизация', 'critical');

      const login = await (await new LoginPage(page()).open()).submit(c.username, c.password);

      expect(await login.error.textContent()).to.contain(c.expectedError);
      expect(page().url()).to.equal(`${config.ui.baseUrl}/`);
    });
  }
});
