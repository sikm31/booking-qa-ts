import * as allure from 'allure-js-commons';
import { Page } from 'playwright';
import { config } from '../core/config';
import { Customer } from '../data/test-data';
import { CheckoutPage } from '../pages/checkout.page';
import { InventoryPage } from '../pages/inventory.page';
import { LoginPage } from '../pages/login.page';

/** Бизнес-шаги магазина поверх Page Objects, аналог ShopSteps.java. */
export class ShopSteps {
  constructor(private readonly page: Page) {}

  async loginAsStandardUser(): Promise<InventoryPage> {
    return allure.step('Войти стандартным пользователем', async () => {
      const login = await new LoginPage(this.page).open();
      return login.loginAs(config.ui.user, config.ui.password);
    });
  }

  async buy(productName: string, customer: Customer): Promise<CheckoutPage> {
    return allure.step(`Купить '${productName}'`, async () => {
      const inventory = await this.loginAsStandardUser();
      await inventory.addToCart(productName);
      const cart = await inventory.openCart();
      const checkout = await cart.checkout();
      await checkout.fillCustomer(customer);
      return checkout.finish();
    });
  }
}
