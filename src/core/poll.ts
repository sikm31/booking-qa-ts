import * as allure from 'allure-js-commons';
import { setTimeout as sleep } from 'node:timers/promises';

export interface PollOptions {
  /** Сколько всего ждать результата. */
  timeoutMs?: number;
  /** Пауза между попытками. */
  intervalMs?: number;
}

/**
 * Ожидание асинхронного результата через polling — аналог Awaitility из Java.
 *
 * Вызывает attempt(), пока он не вернёт значение (не undefined) или не истечёт таймаут.
 * Ошибка в attempt() не прерывает ожидание: в момент опроса система может быть
 * ещё не готова. Последняя ошибка попадает в сообщение о таймауте.
 */
export async function poll<T>(
  description: string,
  attempt: () => Promise<T | undefined>,
  { timeoutMs = 20_000, intervalMs = 250 }: PollOptions = {},
): Promise<T> {
  return allure.step(`Дождаться: ${description} (до ${timeoutMs / 1000} с)`, async () => {
    const deadline = Date.now() + timeoutMs;
    let attempts = 0;
    let lastError: unknown;
    while (true) {
      attempts++;
      try {
        const result = await attempt();
        if (result !== undefined) return result;
      } catch (e) {
        lastError = e;
      }
      if (Date.now() + intervalMs > deadline) break;
      await sleep(intervalMs);
    }
    const cause = lastError instanceof Error ? `; последняя ошибка: ${lastError.message}` : '';
    throw new Error(`Не дождались за ${timeoutMs} мс (${attempts} попыток): ${description}${cause}`);
  });
}
