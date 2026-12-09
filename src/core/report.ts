import * as allure from 'allure-js-commons';

type Severity = 'blocker' | 'critical' | 'normal' | 'minor' | 'trivial';

/**
 * Метки Allure для теста — аналог @Epic, @Feature, @Severity из Java.
 * В Mocha нет аннотаций, поэтому метки ставятся вызовом в начале it().
 */
export async function meta(epic: string, feature: string, severity: Severity = 'normal'): Promise<void> {
  await allure.epic(epic);
  await allure.feature(feature);
  await allure.severity(severity);
}
