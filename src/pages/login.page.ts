import * as allure from 'allure-js-commons';
import { BasePage } from './base.page';
import { InventoryPage } from './inventory.page';

export class LoginPage extends BasePage {
  readonly username = this.page.getByTestId('username');
  readonly password = this.page.getByTestId('password');
  readonly loginButton = this.page.getByTestId('login-button');
  readonly error = this.page.getByTestId('error');

  async open(): Promise<this> {
    await allure.step('Открыть страницу входа', () => this.page.goto('/'));
    return this;
  }

  async loginAs(user: string, pass: string): Promise<InventoryPage> {
    await allure.step(`Войти как '${user}'`, () => this.fillAndSubmit(user, pass));
    return new InventoryPage(this.page);
  }

  async submit(user: string, pass: string): Promise<this> {
    await allure.step(`Отправить форму входа: '${user}'`, () => this.fillAndSubmit(user, pass));
    return this;
  }

  private async fillAndSubmit(user: string, pass: string): Promise<void> {
    await this.username.fill(user);
    await this.password.fill(pass);
    await this.loginButton.click();
  }
}
