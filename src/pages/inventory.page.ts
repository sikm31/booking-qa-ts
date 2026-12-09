import * as allure from 'allure-js-commons';
import { BasePage } from './base.page';
import { CartPage } from './cart.page';

export class InventoryPage extends BasePage {
  readonly title = this.page.getByTestId('title');
  readonly cartBadge = this.page.getByTestId('shopping-cart-badge');
  readonly items = this.page.getByTestId('inventory-item');
  readonly productImages = this.items.getByRole('img');
  private readonly cartLink = this.page.getByTestId('shopping-cart-link');

  /** Сколько картинок товаров браузер успел загрузить и отрисовать. */
  loadedImagesCount(): Promise<number> {
    return this.productImages.evaluateAll((imgs) =>
      (imgs as HTMLImageElement[]).filter((img) => img.complete && img.naturalWidth > 0).length,
    );
  }

  private item(productName: string) {
    return this.page.getByTestId('inventory-item').filter({ hasText: productName });
  }

  async addToCart(...productNames: string[]): Promise<this> {
    for (const name of productNames) {
      await allure.step(`Добавить в корзину: '${name}'`, () =>
        this.item(name).getByRole('button', { name: 'Add to cart' }).click(),
      );
    }
    return this;
  }

  async openCart(): Promise<CartPage> {
    await allure.step('Открыть корзину', () => this.cartLink.click());
    return new CartPage(this.page);
  }
}
