import * as allure from 'allure-js-commons';
import { setTimeout as sleep } from 'node:timers/promises';
import { Page, Request, Route } from 'playwright';

/** Перехват по шаблону URL: сколько запросов он поймал и какие именно. */
export class Interception {
  readonly requests: Request[] = [];

  get hits(): number {
    return this.requests.length;
  }
}

/**
 * Подмена сети в браузере через page.route() — аналог WireMock/Mountebank, только для фронтенда:
 * запросы страницы перехватываются в самом Playwright, бэкенд и прокси не нужны.
 *
 * Маршруты живут столько же, сколько страница: контекст закрывается после каждого теста
 * (src/hooks/ui.hooks.ts), поэтому снимать их вручную не нужно.
 * Шаблон URL — glob Playwright ('**\/assets/*.jpg') или RegExp.
 */
export class Network {
  constructor(private readonly page: Page) {}

  /** Ответить вместо бэкенда: ошибка сервера, пустой ответ, заглушка. Запрос до сервера не доходит. */
  respondWith(url: string | RegExp, status: number, body = ''): Promise<Interception> {
    return this.intercept(`Ответ ${status} на ${url}`, url, (route) =>
      route.fulfill({ status, body, contentType: 'text/plain' }),
    );
  }

  /** Обрыв соединения: так браузер видит недоступный хост или сброшенное соединение. */
  abort(url: string | RegExp): Promise<Interception> {
    return this.intercept(`Обрыв соединения для ${url}`, url, (route) => route.abort('connectionfailed'));
  }

  /** Медленный ответ: запрос уходит на настоящий сервер после задержки. */
  delay(url: string | RegExp, ms: number): Promise<Interception> {
    return this.intercept(`Задержка ${ms} мс для ${url}`, url, async (route) => {
      await sleep(ms);
      await route.continue();
    });
  }

  private async intercept(
    title: string,
    url: string | RegExp,
    handler: (route: Route) => Promise<void>,
  ): Promise<Interception> {
    const interception = new Interception();
    await allure.step(`Подменить сеть: ${title}`, () =>
      this.page.route(url, async (route) => {
        interception.requests.push(route.request());
        // Тест мог закончиться, пока запрос ждал задержки: страница уже закрыта, это не ошибка
        await handler(route).catch(() => undefined);
      }),
    );
    return interception;
  }
}
