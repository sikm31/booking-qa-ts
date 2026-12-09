# booking-qa-ts

Фреймворк автотестов для UI и API на **TypeScript: Mocha + Chai + Playwright + Mountebank + Allure**.
Это TypeScript-версия [booking-qa-project](https://github.com/sikm31/booking-qa-project) на Java: те же сценарии и та же архитектура, поэтому проекты удобно сравнивать.

Тестируемые демо-приложения:
- UI: [SauceDemo](https://www.saucedemo.com), интернет-магазин
- API: [Restful-Booker](https://restful-booker.herokuapp.com/apidoc/index.html), CRUD бронирований

## Стек

| Задача | Инструмент |
|---|---|
| Язык и сборка | TypeScript 5, Node.js 22+, npm, tsx (запуск TS без компиляции) |
| Раннер | **Mocha** для всех тестов: UI, API и mock; UI запускается параллельно (`--parallel`) |
| Проверки | **Chai** (`expect`) |
| UI | Playwright (библиотека): браузер, auto-wait локаторов, трейсы |
| API | axios + интерфейсы TypeScript |
| Тестовые данные | @faker-js/faker, CSV для data-driven |
| Моки | Mountebank в Docker |
| Конфиги | YAML по окружениям |
| Отчёты | Allure Report 3 (шаги, HTTP-логи, скриншоты, Playwright trace) и Allure TestOps (allurectl) |
| CI | GitLab CI + GitLab Pages, Docker-образ в GitLab Registry |
| Инфраструктура | Docker Compose локально, Kubernetes (Job + Mountebank) |

## Java → TypeScript: что чему соответствует

| Java-проект | Этот проект | Разница |
|---|---|---|
| JUnit 6 | Mocha `describe` / `it` / хуки | Теги вместо `@Tag` пишутся в названии (`@smoke`), фильтр через `--grep` |
| AssertJ, web-first assertions | Chai `expect` | Ожидание даёт Playwright: `textContent()`, `waitFor()`, `waitForURL()` ждут элемент сами |
| `PlaywrightExtension`, `BrowserManager`, `PageHolder` (ThreadLocal) | `src/hooks/ui.hooks.ts` (root hooks Mocha) | Браузер один на процесс-воркер, контекст новый на каждый тест. ThreadLocal не нужен: воркеры — отдельные процессы |
| `@Step` (AspectJ) | `allure.step(...)` | Шаг — явный вызов, без аспектов |
| `@Epic`, `@Feature`, `@Severity` | `meta(...)` в начале `it()` | |
| REST Assured + Jackson, records | axios + интерфейсы | JSON сразу объект, десериализация не нужна. `validateStatus: () => true`: статус проверяет тест |
| WireMock (в JVM теста) | Mountebank (отдельный контейнер) | Заглушки создаются по HTTP через админ-API `:2525`, запросы проверяются через `recordRequests` |
| `@ParameterizedTest` + `@CsvFileSource` | цикл `for` по `readCsv()` с `it()` внутри | |
| Datafaker | @faker-js/faker | |
| GitHub Actions + Pages | GitLab CI + GitLab Pages | |
| PostgreSQL + JdbcTemplate | — | В вакансии БД не требуется; можно добавить через `pg` |

## Архитектура

```
src/
├── core/       config.ts (YAML + env), report.ts (метки Allure)
├── hooks/      ui.hooks.ts — root hooks Mocha: браузер, контекст, трейс, вложения при падении
├── pages/      Page Objects: LoginPage, InventoryPage, CartPage, CheckoutPage
├── api/        http.ts (axios + логи в Allure), AuthClient, BookingClient, models
├── mocks/      mountebank.ts — клиент админ-API Mountebank
├── steps/      бизнес-шаги: ShopSteps (UI), BookingSteps (API)
└── data/       TestData (faker), readCsv

tests/
├── ui/         login.test.ts (smoke + data-driven), checkout.test.ts (E2E-сценарии)
├── api/        CRUD, идемпотентность PUT, PATCH, 403 без токена
├── mock/       проверки клиента на Mountebank
└── data/       login_negative.csv

config/         dev.yaml, stage.yaml
docker/         Dockerfile (образ Playwright + тесты + allurectl)
k8s/            mountebank.yaml, tests-job.yaml
.mocharc.cjs    API и mock;  .mocharc.ui.cjs — UI (+ хуки браузера, parallel)
```

Слои: **tests → steps → pages / api clients → core**. Тесты не содержат локаторов и HTTP-деталей.

## Запуск

```bash
npm install                     # первый раз; закоммитьте package-lock.json, CI использует npm ci
npm run browsers:install        # Chromium для Playwright (не нужен, если есть Google Chrome)

npm run mb:up                   # Mountebank в Docker (нужен для mock-тестов)
npm run test:smoke              # smoke: API + mock + UI
npm run test:regression         # всё, кроме @quarantine
npm run test:api                # только API
npm run test:ui                 # только UI, 4 воркера
THREADS=8 npm run test:ui       # другое число воркеров
ENV=stage npm run test:api      # другое окружение
BROWSER_CHANNEL= npm run test:ui        # Chromium из Playwright вместо Google Chrome
BROWSER_NAME=firefox npm run test:ui    # другой браузер (сначала npx playwright install firefox)

npm run allure:generate && npm run allure:open
npm run trace -- trace.zip      # открыть Playwright trace из Allure
npm run typecheck
```

Всё в Docker, без Node на машине:
```bash
docker compose --profile tests run --rm tests                   # smoke
docker compose --profile tests run --rm tests test:regression
```

## Конфигурация

Файл `config/{ENV}.yaml`, ENV по умолчанию `dev`. Приоритет:
1. Переменная окружения (relaxed binding как в Spring Boot): `ui.baseUrl` → `UI_BASE_URL` или `UI_BASEURL`
2. YAML с плейсхолдерами `${VAR}` и `${VAR:default}`

Секреты не коммитятся: в CI они приходят из GitLab CI/CD Variables, в Kubernetes — из Secret `qa-credentials`.

## Теги

| Тег | Что входит |
|---|---|
| `@smoke` | Критичные пути, на каждый MR |
| `@regression` | Полная регрессия, ночью |
| `@ui`, `@api`, `@mock` | По типу тестов |
| `@quarantine` | Нестабильные тесты, исключены из регрессии |

## Параллельность и стабильность

- UI: Mocha `--parallel`, каждый файл тестов в своём процессе со своим браузером; у каждого теста новый `BrowserContext`.
- API: у каждого клиента свой экземпляр axios, без глобального состояния; токен кешируется на запуск.
- Каждый тест создаёт свои уникальные данные и удаляет их в `afterEach`.
- Только явные ожидания Playwright, никаких `sleep`; анимации отключены (`reducedMotion`).
- При падении UI-теста в Allure прикладываются скриншот, URL и Playwright trace.
- В CI Mocha делает 1 ретрай (`retries`), ретраи подом в Kubernetes отключены (`backoffLimit: 0`).

## CI (GitLab)

| Стадия | Джоба | Когда |
|---|---|---|
| check | `typecheck` | всегда |
| build | `build-image` — образ в GitLab Registry | всегда |
| test | `smoke` | MR и push в main |
| test | `regression` | Schedule и ручной запуск (выбор ENV) |
| report | `pages` — Allure-отчёт в GitLab Pages | после регрессии |
| deploy | `e2e-k8s` — регрессия как Job в Kubernetes | вручную |

Mountebank в CI поднимается как `services` с alias `mountebank`.
Если задан `ALLURE_TOKEN`, тесты запускаются через `allurectl watch`, и результаты в реальном времени уходят в Allure TestOps.

## Kubernetes

```bash
kubectl create namespace qa-e2e
kubectl -n qa-e2e create secret generic qa-credentials --from-literal=API_USER=... --from-literal=API_PASSWORD=...
kubectl apply -f k8s/mountebank.yaml
sed "s|\${IMAGE}|registry.gitlab.com/<group>/booking-qa-ts:<tag>|" k8s/tests-job.yaml | kubectl apply -f -
kubectl -n qa-e2e logs -f job/e2e-tests
```

## Что можно добавить дальше

- Тесты асинхронной обработки: RabbitMQ в Docker Compose, публикация сообщения и ожидание результата через polling
- Подмена сети в UI через `page.route()`: ошибки бэкенда и медленные ответы прямо в браузере.
- Отчёт JUnit для виджета тестов в Merge Request (`mocha-junit-reporter` в `extraReporters`).
