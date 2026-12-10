# Образ с тестами. Базовый образ Playwright уже содержит Chromium нужной версии и системные зависимости.
# Версия образа должна совпадать с версией пакета playwright в package.json (там она зафиксирована без ^).
FROM mcr.microsoft.com/playwright:v1.65.2-noble

WORKDIR /tests
ENV CI=true \
    BROWSER_CHANNEL=chromium \
    NODE_ENV=test

# allurectl — CLI для отправки результатов в Allure TestOps (используется в CI и в Kubernetes Job)
ADD https://github.com/allure-framework/allurectl/releases/latest/download/allurectl_linux_amd64 /usr/local/bin/allurectl
RUN chmod +x /usr/local/bin/allurectl

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY . .

# Запуск: docker run booking-qa-ts test:smoke | test:regression | test:api
ENTRYPOINT ["npm", "run"]
CMD ["test:smoke"]
