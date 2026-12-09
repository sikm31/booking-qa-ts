import axios, { AxiosInstance } from 'axios';
import * as allure from 'allure-js-commons';
import { config } from '../core/config';

/**
 * Клиент админ-API Mountebank (порт 2525) — аналог WireMockServer.
 * Разница с WireMock: Mountebank — отдельный процесс (Docker-контейнер),
 * заглушки («imposters») создаются по HTTP, а не внутри JVM теста.
 */
export interface Stub {
  predicates?: Record<string, unknown>[];
  responses: { is: { statusCode: number; headers?: Record<string, string>; body?: unknown } }[];
}

export interface RecordedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: string;
}

export class Mountebank {
  private readonly admin: AxiosInstance;

  constructor(adminUrl: string = config.mock.adminUrl) {
    this.admin = axios.create({ baseURL: adminUrl, timeout: 10_000 });
  }

  /** Базовый URL imposter'а, по которому ходит тестируемый клиент. */
  static urlFor(port: number = config.mock.port): string {
    return `http://${config.mock.host}:${port}`;
  }

  async createImposter(stubs: Stub[], port: number = config.mock.port): Promise<void> {
    const imposter = { port, protocol: 'http', recordRequests: true, stubs };
    await allure.attachment(`Mountebank imposter :${port}`, JSON.stringify(imposter, null, 2), 'application/json');
    await this.admin.post('/imposters', imposter);
  }

  async recordedRequests(port: number = config.mock.port): Promise<RecordedRequest[]> {
    const res = await this.admin.get(`/imposters/${port}`);
    return res.data.requests ?? [];
  }

  /** Удаление идемпотентно: Mountebank отвечает 200, даже если imposter'а нет. */
  async deleteImposter(port: number = config.mock.port): Promise<void> {
    await this.admin.delete(`/imposters/${port}`);
  }
}

/** Заголовки в Mountebank хранятся с исходным регистром, поэтому ищем без учёта регистра. */
export function header(req: RecordedRequest, name: string): string | undefined {
  const key = Object.keys(req.headers).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? req.headers[key] : undefined;
}
