import { expect } from 'chai';
import { config } from '../../src/core/config';
import { meta } from '../../src/core/report';
import { page } from '../../src/hooks/ui.hooks';
import { LoginPage } from '../../src/pages/login.page';
import { ShopSteps } from '../../src/steps/shop.steps';
import { Network } from '../../src/ui/network';

// SauceDemo — статический фронтенд: своего API у него нет. Из сети он берёт
// скрипт приложения, картинки товаров и шлёт события в сервис телеметрии Backtrace.
const TELEMETRY = 'https://events.backtrace.io/**';
const PRODUCT_IMAGES = '**/assets/*.jpg';
const APP_SCRIPT = /\/assets\/index-[\w-]+\.js$/;

describe('Подмена сети в браузере @ui', () => {
  it('Сбой сервиса телеметрии (503) не мешает входу и покупке @regression', async () => {
    await meta('Магазин', 'Устойчивость к сбоям сети', 'critical');
    const telemetry = await new Network(page()).respondWith(TELEMETRY, 503, 'Service Unavailable');

    const inventory = await new ShopSteps(page()).loginAsStandardUser();
    await inventory.addToCart('Sauce Labs Backpack');

    expect(await inventory.cartBadge.textContent()).to.equal('1');
    // Проверяем, что перехват сработал: иначе тест прошёл бы и без сбоя
    expect(telemetry.hits, 'запросы в телеметрию').to.be.greaterThan(0);
  });

  it('Каталог работает, если картинки товаров отдают 500 @regression', async () => {
    await meta('Магазин', 'Устойчивость к сбоям сети');
    const images = await new Network(page()).respondWith(PRODUCT_IMAGES, 500);

    const inventory = await new ShopSteps(page()).loginAsStandardUser();
    await inventory.items.first().waitFor();

    expect(await inventory.items.count()).to.equal(6);
    expect(images.hits, 'запросы картинок').to.equal(6);
    expect(await inventory.loadedImagesCount(), 'загруженные картинки').to.equal(0);

    await inventory.addToCart('Sauce Labs Bike Light');
    expect(await inventory.cartBadge.textContent()).to.equal('1');
  });

  it('Медленные картинки не блокируют добавление в корзину @regression', async () => {
    await meta('Магазин', 'Устойчивость к сбоям сети');
    const delayMs = 5_000;
    await new Network(page()).delay(PRODUCT_IMAGES, delayMs);

    const inventory = await new ShopSteps(page()).loginAsStandardUser();
    const started = Date.now();
    await inventory.addToCart('Sauce Labs Onesie');

    expect(await inventory.cartBadge.textContent()).to.equal('1');
    expect(Date.now() - started, 'время до появления товара в корзине, мс').to.be.lessThan(delayMs);
    expect(await inventory.loadedImagesCount(), 'картинки ещё грузятся').to.equal(0);

    // Когда задержка проходит, картинки догружаются сами
    await page().waitForFunction(
      () => Array.from(document.querySelectorAll<HTMLImageElement>('img.inventory_item_img')).every((i) => i.naturalWidth > 0),
      undefined,
      { timeout: delayMs + 25_000 },
    );
    expect(await inventory.loadedImagesCount()).to.equal(6);
  });

  it('Медленный скрипт приложения: вход дожидается загрузки без sleep @regression', async () => {
    await meta('Магазин', 'Устойчивость к сбоям сети');
    const delayMs = 3_000;
    const script = await new Network(page()).delay(APP_SCRIPT, delayMs);

    const started = Date.now();
    const login = await new LoginPage(page()).open();
    const inventory = await login.loginAs(config.ui.user, config.ui.password);

    expect(await inventory.title.textContent()).to.equal('Products');
    expect(script.hits, 'запросы скрипта приложения').to.equal(1);
    // Задержка действительно была, а явных ожиданий в тесте нет: ждёт сам Playwright
    expect(Date.now() - started, 'время входа, мс').to.be.at.least(delayMs);
  });
});
