import * as allure from 'allure-js-commons';
import { AxiosInstance } from 'axios';
import { config } from '../core/config';
import { createHttp } from './http';
import { AuthResponse } from './models';

export class AuthClient {
  private readonly http: AxiosInstance;

  constructor(baseUrl: string = config.api.baseUrl) {
    this.http = createHttp(baseUrl);
  }

  /** Токен для PUT/PATCH/DELETE. В Restful-Booker ошибка входа приходит с кодом 200 и полем reason. */
  async token(): Promise<string> {
    return allure.step('Получить токен авторизации', async () => {
      const res = await this.http.post<AuthResponse>('/auth', {
        username: config.api.user,
        password: config.api.password,
      });
      if (res.status !== 200 || !res.data.token) {
        throw new Error(`Авторизация не прошла: ${res.status} ${res.data.reason ?? ''}`);
      }
      return res.data.token;
    });
  }
}
