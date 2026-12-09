import * as allure from 'allure-js-commons';
import { AxiosInstance, AxiosResponse } from 'axios';
import { config } from '../core/config';
import { createHttp } from './http';
import { Booking, CreatedBooking } from './models';

/** Клиент /booking. Тест сам проверяет статус, клиент только отправляет запрос. */
export class BookingClient {
  private readonly http: AxiosInstance;

  constructor(baseUrl: string = config.api.baseUrl) {
    this.http = createHttp(baseUrl);
  }

  async create(booking: Booking): Promise<AxiosResponse<CreatedBooking>> {
    return allure.step('POST /booking', () => this.http.post<CreatedBooking>('/booking', booking));
  }

  async get(id: number): Promise<AxiosResponse<Booking>> {
    return allure.step(`GET /booking/${id}`, () => this.http.get<Booking>(`/booking/${id}`));
  }

  async update(id: number, booking: Booking, token: string): Promise<AxiosResponse<Booking>> {
    return allure.step(`PUT /booking/${id}`, () =>
      this.http.put<Booking>(`/booking/${id}`, booking, { headers: cookie(token) }),
    );
  }

  async partialUpdate(id: number, patch: Partial<Booking>, token: string): Promise<AxiosResponse<Booking>> {
    return allure.step(`PATCH /booking/${id}`, () =>
      this.http.patch<Booking>(`/booking/${id}`, patch, { headers: cookie(token) }),
    );
  }

  async delete(id: number, token?: string): Promise<AxiosResponse<string>> {
    return allure.step(`DELETE /booking/${id}`, () =>
      this.http.delete<string>(`/booking/${id}`, { headers: cookie(token) }),
    );
  }
}

function cookie(token?: string): Record<string, string> {
  return token ? { Cookie: `token=${token}` } : {};
}
