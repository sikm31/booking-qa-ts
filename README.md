# booking-qa-ts

[![tests](https://github.com/sikm31/booking-qa-ts/actions/workflows/tests.yml/badge.svg)](https://github.com/sikm31/booking-qa-ts/actions/workflows/tests.yml)

Последний Allure-отчёт ночной регрессии: https://sikm31.github.io/booking-qa-ts/

Фреймворк автотестов для UI, API и асинхронной обработки на **TypeScript: Mocha + Chai + Playwright + Mountebank + RabbitMQ + Allure**.
Это TypeScript-версия [booking-qa-project](https://github.com/sikm31/booking-qa-project) на Java: те же сценарии и та же архитектура, поэтому проекты удобно сравнивать.

Тестируемые демо-приложения:
- UI: [SauceDemo](https://www.saucedemo.com), интернет-магазин
- API: [Restful-Booker](https://restful-booker.herokuapp.com/apidoc/index.html), CRUD бронирований
- Асинхронная обработка: `booking-worker` из этого репозитория (`services/booking-worker`), он берёт заявки из RabbitMQ и создаёт бронирования в Restful-Booker

## Стек

| Задача | Инструмент |
|---|---|
| Язык и сборка | TypeScript 5, Node.js 22+, npm, tsx (запуск TS без компиляции) |
| Раннер | **Mocha** для всех тестов: UI, API, mock и async; UI запускается параллельно (`--parallel`) |
| Проверки | **Chai** (`expect`) |
| UI | Playwright (библиотека): браузер, auto-wait локаторов, трейсы, подмена сети через `page.route()` |
| API | axios + интерфейсы TypeScript |
| Тестовые данные | @faker-js/faker, CSV для data-driven |
| Моки | Mountebank в Docker |
| Очереди | RabbitMQ в Docker, amqplib; ожидание результата через polling |
| Конфиги | YAML по окружениям |
| Нагрузка | **Artillery** (сценарий в YAML, функции на TypeScript), локальный Restful-Booker в Docker |
| Отчёты | Allure Report 3 (шаги, HTTP-логи, сообщения очередей, скриншоты, Playwright trace), Allure TestOps (allurectl), JUnit XML для MR/PR |
| CI | GitLab CI + GitLab Pages (образы в GitLab Registry) и GitHub Actions + GitHub Pages |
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
| Awaitility | `poll()` из `src/core/poll.ts` | Шаг Allure с таймаутом и интервалом, последняя ошибка попадает в сообщение |
| `@ParameterizedTest` + `@CsvFileSource` | цикл `for` по `readCsv()` с `it()` внутри | |
| Datafaker | @faker-js/faker | |
| GitHub Actions + Pages | GitLab CI + GitLab Pages | |
| PostgreSQL + JdbcTemplate | — | В вакансии БД не требуется; можно добавить через `pg` |

## Архитектура

```
src/
├── core/       config.ts (YAML + env), report.ts (метки Allure), poll.ts (ожидание через polling),
│               allure-reporter.cjs (репортер Mocha: Allure + spec + JUnit XML)
├── hooks/      ui.hooks.ts — root hooks Mocha: браузер, контекст, трейс, вложения при падении
├── pages/      Page Objects: LoginPage, InventoryPage, CartPage, CheckoutPage
├── ui/         network.ts — подмена сети в браузере через page.route()
├── api/        http.ts (axios + логи в Allure), AuthClient, BookingClient, models
├── mocks/      mountebank.ts — клиент админ-API Mountebank
├── mq/         rabbit.ts (публикация и подписка с polling), topology.ts (очереди и exchange)
├── steps/      бизнес-шаги: ShopSteps (UI), BookingSteps (API)
└── data/       TestData (faker), readCsv

tests/
├── ui/         login.test.ts (smoke + data-driven), checkout.test.ts (E2E), network.test.ts (page.route)
├── api/        CRUD, идемпотентность PUT, PATCH, 403 без токена
├── mock/       проверки клиента на Mountebank
├── async/      заявки через RabbitMQ: подтверждение, отказ, dead letter queue
└── data/       login_negative.csv

services/
└── booking-worker/   тестируемый асинхронный сервис (Node.js 22 запускает worker.ts без сборки)

perf/           booking.yml — нагрузочный сценарий Artillery, processor.ts — данные из TestData

config/         dev.yaml, stage.yaml
docker/         Dockerfile (образ Playwright + тесты + allurectl)
k8s/            mountebank.yaml, rabbitmq.yaml (RabbitMQ + booking-worker), tests-job.yaml
.github/        workflows/tests.yml — GitHub Actions
.mocharc.cjs    API, mock и async;  .mocharc.ui.cjs — UI (+ хуки браузера, parallel)
```

Слои: **tests → steps → pages / api clients → core**. Тесты не содержат локаторов и HTTP-деталей.

## Запуск

```bash
npm install                     # первый раз; закоммитьте package-lock.json, CI использует npm ci
npm run browsers:install        # Chromium для Playwright (не нужен, если есть Google Chrome)

npm run env:up                  # Mountebank, RabbitMQ и booking-worker в Docker (для mock- и async-тестов)
npm run test:smoke              # smoke: API + mock + async + UI
npm run test:regression         # всё, кроме @quarantine
npm run test:api                # только API
npm run test:async              # только асинхронные (RabbitMQ)
npm run test:ui                 # только UI, 4 воркера
THREADS=8 npm run test:ui       # другое число воркеров
ENV=stage npm run test:api      # другое окружение
BROWSER_CHANNEL=chromium npm run test:ui        # Chromium из Playwright вместо Google Chrome
BROWSER_NAME=firefox npm run test:ui    # другой браузер (сначала npx playwright install firefox)

npm run env:down                # остановить контейнеры

npm run allure:generate && npm run allure:open
npm run trace -- trace.zip      # открыть Playwright trace из Allure
npm run typecheck
```

Всё в Docker, без Node на машине:
```bash
docker compose --profile tests run --rm tests                   # smoke
docker compose --profile tests run --rm tests test:regression
docker compose --profile tests run --rm --build tests           # после изменения кода или Dockerfile
```

Образ тестов собирается из `mcr.microsoft.com/playwright:vX.Y.Z-noble`, и версия должна совпадать с пакетом `playwright` в `package.json` (он зафиксирован без `^`).
Если они разойдутся, тесты в Docker упадут с `Executable doesn't exist … Please update docker image`. При обновлении Playwright меняйте обе версии и пересобирайте образ.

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
| `@ui`, `@api`, `@mock`, `@async` | По типу тестов |
| `@quarantine` | Нестабильные тесты, исключены из регрессии |

## Параллельность и стабильность

- UI: Mocha `--parallel`, каждый файл тестов в своём процессе со своим браузером; у каждого теста новый `BrowserContext`.
- API: у каждого клиента свой экземпляр axios, без глобального состояния; токен кешируется на запуск.
- Каждый тест создаёт свои уникальные данные и удаляет их в `afterEach`.
- Только явные ожидания Playwright, никаких `sleep`; анимации отключены (`reducedMotion`).
- При падении UI-теста в Allure прикладываются скриншот, URL и Playwright trace.
- В CI Mocha делает 1 ретрай (`retries`), ретраи подом в Kubernetes отключены (`backoffLimit: 0`).

## Асинхронные тесты (RabbitMQ)

```
тест ──▶ booking.requests ──▶ booking-worker ──▶ Restful-Booker
                │                    │
                │ nack               └──▶ exchange booking.events: booking.confirmed / rejected / failed ──▶ тест (polling)
                ▼
         booking.dlx ──▶ booking.requests.dlq
```

- Тест создаёт свою временную очередь (exclusive), привязывает её к `booking.events` **до** публикации и ждёт событие со своим `correlationId` через `poll()`: `basic.get` каждые 250 мс, таймаут 20 с. Чужие сообщения не мешают, даже если запусков несколько.
- Подтверждённая заявка дополнительно проверяется через REST: `GET /booking/{id}` возвращает те же данные, а в `afterEach` бронирование удаляется.
- Сообщение, которое не разбирается как JSON, обработчик отклоняет, и оно уходит в dead letter exchange. Тест проверяет заголовок `x-death`.
- Очереди объявляют и обработчик, и тесты (`src/mq/topology.ts`), поэтому тесты не зависят от порядка старта. Если параметры разойдутся, RabbitMQ ответит `PRECONDITION_FAILED`.
- Веб-консоль RabbitMQ при локальном запуске: http://localhost:15672 (qa / qa).

## Подмена сети в UI (`page.route()`)

У SauceDemo нет своего API: из сети он загружает скрипт приложения, картинки товаров и шлёт события в сервис телеметрии Backtrace. `src/ui/network.ts` перехватывает эти запросы прямо в браузере:

| Тест | Подмена |
|---|---|
| Сбой телеметрии не мешает входу и покупке | `events.backtrace.io` отвечает 503 |
| Каталог работает без картинок | картинки товаров отвечают 500 |
| Медленные картинки не блокируют корзину | картинки приходят через 5 с |
| Медленный скрипт приложения | бандл JS приходит через 3 с, Playwright дожидается сам, без `sleep` |

Каждый тест проверяет, что перехват действительно сработал (`hits`), иначе он прошёл бы и без сбоя.

## Нагрузочные тесты (Artillery)

Сценарий `perf/booking.yml`: токен берётся один раз (`before`), затем виртуальные пользователи
создают, читают, обновляют и удаляют бронирование (вес 3) или запрашивают список (вес 1).
Тело бронирования генерирует `perf/processor.ts` через `TestData` из `src/data`: Artillery работает на Node.js
и сам собирает TypeScript, поэтому код фреймворка переиспользуется без копирования.

```bash
npm run perf:up            # локальный Restful-Booker в Docker на http://localhost:3001
npm run test:perf          # нагрузка: разогрев 1→10 RPS, 60 с по 10 RPS, пик до 25 RPS
npm run test:perf:smoke    # 2 пользователя против публичного стенда: проверка, что сценарий рабочий
```

Нагрузку даём только на локальную копию: `restful-booker.herokuapp.com` — чужой демо-сервис.
Пороги заданы в `ensure` по окружениям (`local`: p95 < 300 мс, p99 < 800 мс, ошибок < 1%).
Если они не выполнены, Artillery завершается с кодом 1 и job в CI падает. Проверки ответов (`expect`)
считаются ошибками. Результаты сохраняются в `reports/perf/*.json`, метрики выводятся по каждому запросу (`metrics-by-endpoint`).

В CI нагрузочный тест запускается ночью и вручную: job `perf` в GitHub Actions и GitLab CI, JSON-отчёт сохраняется в артефактах.

## Отчёты

- **Allure:** `allure-results/`, отчёт через `npm run allure:generate`.
- **JUnit XML:** `reports/junit/*.xml`. GitLab показывает его в виджете тестов Merge Request, GitHub — в check «Tests» у Pull Request.
- Репортер задан в `src/core/allure-reporter.cjs`, а не через `reporterOptions` в `.mocharc.cjs`. Mocha 11.8 разбирает `reporterOptions` из конфига как строки `key=value`, а на объекте молча завершается с кодом 0, не запустив ни одного теста.
- JUnit пишет встроенный в Mocha `xunit`: `mocha-junit-reporter` падает в режиме `--parallel`.

## CI (GitLab)

| Стадия | Джоба | Когда |
|---|---|---|
| check | `typecheck` | всегда |
| build | `build-image` — образы тестов и booking-worker в GitLab Registry | всегда |
| test | `smoke` | MR и push в main |
| test | `regression` | Schedule и ручной запуск (выбор ENV) |
| report | `pages` — Allure-отчёт в GitLab Pages | после регрессии |
| deploy | `e2e-k8s` — регрессия как Job в Kubernetes | вручную |

Mountebank, RabbitMQ и booking-worker поднимаются как `services` (alias `mountebank`, `rabbitmq`, `booking-worker`, с `FF_NETWORK_PER_BUILD`, чтобы сервисы видели друг друга).
JUnit из `reports/junit/` попадает в виджет тестов Merge Request.
Если задан `ALLURE_TOKEN`, тесты запускаются через `allurectl watch`, и результаты в реальном времени уходят в Allure TestOps.

## CI (GitHub Actions)

`.github/workflows/tests.yml` повторяет GitLab-пайплайн для репозитория на GitHub:

| Джоба | Что делает | Когда |
|---|---|---|
| `typecheck` | проверка типов | всегда |
| `tests` | Mountebank, RabbitMQ и booking-worker из `docker-compose.yml` прямо на раннере, затем `test:smoke` или `test:regression`; JUnit в check «Tests», `allure-results` в артефактах | smoke на PR и push в `master`/`main`, регрессия ночью (02:00 UTC) и вручную (выбор ENV и набора) |
| `pages` | Allure-отчёт в GitHub Pages: https://sikm31.github.io/booking-qa-ts/ | после ночной и ручной регрессии |

Secrets `UI_USER`, `UI_PASSWORD`, `API_USER`, `API_PASSWORD` нужны только для `ENV=stage`. Для `pages` включите Settings → Pages → Source: GitHub Actions.

## Kubernetes

```bash
kubectl create namespace qa-e2e
kubectl -n qa-e2e create secret generic qa-credentials --from-literal=API_USER=... --from-literal=API_PASSWORD=...
kubectl apply -f k8s/mountebank.yaml
sed "s|\${WORKER_IMAGE}|registry.gitlab.com/<group>/booking-qa-ts/booking-worker:<tag>|" k8s/rabbitmq.yaml | kubectl apply -f -
sed "s|\${IMAGE}|registry.gitlab.com/<group>/booking-qa-ts:<tag>|" k8s/tests-job.yaml | kubectl apply -f -
kubectl -n qa-e2e logs -f job/e2e-tests
```
