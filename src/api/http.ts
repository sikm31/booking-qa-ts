import axios, { AxiosInstance, AxiosResponse } from 'axios';
import * as allure from 'allure-js-commons';

/**
 * Базовый HTTP-клиент, аналог BaseClient.java (REST Assured).
 *
 * - validateStatus: () => true — axios не бросает исключение на 4xx/5xx,
 *   статус проверяет сам тест (как .then().statusCode() в REST Assured).
 * - Каждый запрос и ответ прикладывается к Allure (аналог AllureRestAssured).
 * - Без глобального состояния: у каждого клиента свой экземпляр axios.
 */
export function createHttp(baseURL: string): AxiosInstance {
  const http = axios.create({
    baseURL,
    timeout: 20_000,
    validateStatus: () => true,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  });

  http.interceptors.response.use(async (response) => {
    await attachExchange(response);
    return response;
  });

  return http;
}

async function attachExchange(res: AxiosResponse): Promise<void> {
  const req = res.config;
  const log = {
    request: {
      method: req.method?.toUpperCase(),
      url: `${req.baseURL ?? ''}${req.url ?? ''}`,
      headers: req.headers,
      body: parseMaybeJson(req.data),
    },
    response: {
      status: res.status,
      headers: res.headers,
      body: res.data,
    },
  };
  await allure.attachment(
    `${log.request.method} ${req.url} → ${res.status}`,
    JSON.stringify(log, null, 2),
    'application/json',
  );
}

function parseMaybeJson(data: unknown): unknown {
  if (typeof data !== 'string') return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}
