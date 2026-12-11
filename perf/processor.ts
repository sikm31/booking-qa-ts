// Функции для сценариев Artillery. TypeScript Artillery собирает сам (esbuild),
// поэтому здесь можно переиспользовать код фреймворка: тестовые данные берём из TestData.
import { TestData } from '../src/data/test-data';

interface VUContext {
  vars: Record<string, unknown>;
}

/** Новое бронирование в переменную {{ booking }} — уникальное для каждого виртуального пользователя. */
export async function generateBooking(context: VUContext): Promise<void> {
  const booking = TestData.booking();
  context.vars.booking = booking;
  context.vars.updatedBooking = { ...booking, totalprice: booking.totalprice + 100, additionalneeds: 'Late checkout' };
}
