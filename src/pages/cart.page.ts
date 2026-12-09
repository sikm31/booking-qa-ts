import * as allure from 'allure-js-commons';
import { BasePage } from './base.page';
import { CheckoutPage } from './checkout.page';

export class CartPage extends BasePage {
  readonly itemNames = this.page.getByTestId('inventory-item-name');
  readonly itemPrices = this.page.getByTestId('inventory-item-price');
  private readonly checkoutButton = this.page.getByTestId('checkout');

  async remove(productName: string): Promise<this> {
    await allure.step(`Удалить из корзины: '${productName}'`, () =>
      this.page
        .getByTestId('inventory-item')
        .filter({ hasText: productName })
        .getByRole('button', { name: 'Remove' })
        .click(),
    );
    return this;
  }

  /** Сумма цен товаров в корзине, например ["$29.99", "$9.99"] → 39.98 */
  async pricesSum(): Promise<number> {
    const prices = await this.itemPrices.allTextContents();
    return round2(prices.reduce((sum, p) => sum + parseMoney(p), 0));
  }

  async checkout(): Promise<CheckoutPage> {
    await allure.step('Перейти к оформлению заказа', () => this.checkoutButton.click());
    return new CheckoutPage(this.page);
  }
}

export const parseMoney = (text: string) => Number(text.replace(/[^\d.]/g, ''));
export const round2 = (n: number) => Math.round(n * 100) / 100;
