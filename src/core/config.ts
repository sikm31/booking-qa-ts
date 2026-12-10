import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

/**
 * Конфигурация по окружениям, аналог Config.java.
 *
 * Файл: config/{ENV}.yaml, ENV по умолчанию dev.
 * Приоритет значений:
 *   1. Переменная окружения (relaxed binding): ui.baseUrl → UI_BASE_URL или UI_BASEURL
 *   2. YAML-файл (с плейсхолдерами ${VAR} и ${VAR:default})
 */
export const env = process.env.ENV ?? 'dev';

const file = path.resolve(process.cwd(), 'config', `${env}.yaml`);
if (!fs.existsSync(file)) {
  throw new Error(`Нет файла конфигурации для окружения '${env}': ${file}`);
}

const PLACEHOLDER = /\$\{(\w+)(?::([^}]*))?\}/g;
const resolved = fs
  .readFileSync(file, 'utf8')
  .replace(PLACEHOLDER, (_, name: string, def?: string) => process.env[name] || def || '');
const yamlTree = yaml.load(resolved) as Record<string, unknown>;

function envCandidates(key: string): string[] {
  const flat = key.replace(/\./g, '_').toUpperCase(); // UI_BASEURL
  const snake = key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/\./g, '_')
    .toUpperCase(); // UI_BASE_URL
  return [...new Set([snake, flat])];
}

export function get(key: string): string {
  for (const name of envCandidates(key)) {
    // Пустая переменная = не задана: в CI ${{ secrets.X }} без секрета даёт пустую строку
    const value = process.env[name];
    if (value) return value;
  }
  const value = key.split('.').reduce<unknown>(
    (node, part) => (node as Record<string, unknown> | undefined)?.[part],
    yamlTree,
  );
  if (value === undefined || value === null) {
    throw new Error(`Ключ '${key}' не найден в ${file} и в переменных окружения`);
  }
  return String(value);
}

const bool = (key: string) => get(key).toLowerCase() === 'true';
const num = (key: string) => Number(get(key));

export const config = {
  ui: {
    baseUrl: get('ui.baseUrl'),
    user: get('ui.user'),
    password: get('ui.password'),
  },
  api: {
    baseUrl: get('api.baseUrl'),
    user: get('api.user'),
    password: get('api.password'),
  },
  browser: {
    // chromium — Chromium из Playwright (Docker, CI); chrome — установленный Google Chrome.
    // Явное значение, а не пустая строка: пустая переменная окружения считается незаданной.
    channel: ['', 'chromium'].includes(get('browser.channel')) ? undefined : get('browser.channel'),
    headless: bool('browser.headless'),
    timeoutMs: num('browser.timeoutMs'),
  },
  mock: {
    adminUrl: get('mock.adminUrl'),
    host: get('mock.host'),
    port: num('mock.port'),
  },
  mq: {
    url: get('mq.url'),
  },
} as const;
