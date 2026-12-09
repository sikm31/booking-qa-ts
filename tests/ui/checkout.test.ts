import { expect } from 'chai';
import { meta } from '../../src/core/report';
import { TestData } from '../../src/data/test-data';
import { page } from '../../src/hooks/ui.hooks';
import { ShopSteps } from '../../src/steps/shop.steps';

describe('Покупка @ui', () => {
  it('E2E: покупка товара от входа до подтверждения заказа @smoke', async () => {
    await meta('Магазин', 'Покупка', 'blocker');

    const checkout = await new ShopSteps(page()).buy('Sauce Labs Backpack', TestData.customer());

    expect(await checkout.completeHeader.textContent()).to.equal('Thank you for your order!');
  });

  it('Счётчик и состав корзины после добавления двух товаров @regression', async () => {
    await meta('Магазин', 'Покупка');

    const inventory = await new ShopSteps(page()).loginAsStandardUser();
    await inventory.addToCart('Sauce Labs Backpack', 'Sauce Labs Bike Light');

    expect(await inventory.cartBadge.textContent()).to.equal('2');

    const cart = await inventory.openCart();
    await cart.itemNames.first().waitFor();
    expect(await cart.itemNames.allTextContents()).to.have.members(['Sauce Labs Backpack', 'Sauce Labs Bike Light']);
  });

  it('E2E: удаление товара из корзины пересчитывает сумму заказа @regression', async () => {
    await meta('Магазин', 'Покупка', 'critical');

    const inventory = await new ShopSteps(page()).loginAsStandardUser();
    await inventory.addToCart('Sauce Labs Backpack', 'Sauce Labs Bike Light', 'Sauce Labs Onesie');
    const cart = await inventory.openCart();
    await cart.remove('Sauce Labs Bike Light');

    await cart.itemNames.first().waitFor();
    expect(await cart.itemNames.count()).to.equal(2);
    const expectedTotal = await cart.pricesSum();

    const checkout = await cart.checkout();
    await checkout.fillCustomer(TestData.customer());

    // Сумма на шаге подтверждения совпадает с суммой цен оставшихся товаров
    expect(await checkout.subtotalValue()).to.equal(expectedTotal);
    await checkout.finish();
    expect(await checkout.completeHeader.textContent()).to.equal('Thank you for your order!');
  });
});
