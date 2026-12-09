import * as allure from 'allure-js-commons';
import { expect } from 'chai';
import { AuthClient } from '../api/auth.client';
import { BookingClient } from '../api/booking.client';
import { Booking, CreatedBooking } from '../api/models';

/**
 * Бизнес-шаги API с проверкой статуса, аналог BookingSteps.java.
 * Токен кешируется на весь запуск, чтобы не ходить в /auth в каждом тесте.
 */
export class BookingSteps {
  private static cachedToken?: Promise<string>;

  constructor(
    private readonly client = new BookingClient(),
    private readonly auth = new AuthClient(),
  ) {}

  token(): Promise<string> {
    BookingSteps.cachedToken ??= this.auth.token();
    return BookingSteps.cachedToken;
  }

  async createBooking(booking: Booking): Promise<CreatedBooking> {
    return allure.step(`Создать бронирование для ${booking.firstname}`, async () => {
      const res = await this.client.create(booking);
      expect(res.status, 'статус POST /booking').to.equal(200);
      return res.data;
    });
  }

  async deleteBooking(id: number): Promise<void> {
    return allure.step(`Удалить бронирование ${id}`, async () => {
      const res = await this.client.delete(id, await this.token());
      // 404 допустим: тест мог уже удалить бронирование сам
      expect(res.status, 'статус DELETE /booking').to.be.oneOf([201, 404, 405]);
    });
  }
}
