import * as allure from 'allure-js-commons';
import { Customer } from '../data/test-data';
import { BasePage } from './base.page';
import { parseMoney } from './cart.page';

export class CheckoutPage extends BasePage {
  private readonly firstName = this.page.getByTestId('firstName');
  private readonly lastName = this.page.getByTestId('lastName');
  private readonly postalCode = this.page.getByTestId('postalCode');
  private readonly continueButton = this.page.getByTestId('continue');
  private readonly finishButton = this.page.getByTestId('finish');
  readonly subtotal = this.page.getByTestId('subtotal-label');
  readonly total = this.page.getByTestId('total-label');
  readonly completeHeader = this.page.getByTestId('complete-header');

  async fillCustomer(c: Customer): Promise<this> {
    await allure.step(`Заполнить данные покупателя: ${c.firstName} ${c.lastName}`, async () => {
      await this.firstName.fill(c.firstName);
      await this.lastName.fill(c.lastName);
      await this.postalCode.fill(c.postalCode);
      await this.continueButton.click();
    });
    return this;
  }

  /** "Item total: $39.98" → 39.98 */
  async subtotalValue(): Promise<number> {
    return parseMoney((await this.subtotal.textContent()) ?? '');
  }

  async finish(): Promise<this> {
    await allure.step('Подтвердить заказ', () => this.finishButton.click());
    return this;
  }
}
