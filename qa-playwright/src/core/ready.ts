import type { APIRequestContext, TestInfo } from "@playwright/test";
import { hasApiCredentials, hasDatabaseConfig } from "./env";
import { pingApi, pingUi } from "./http";

export async function skipUnlessApiReady(request: APIRequestContext, testInfo: TestInfo): Promise<void> {
  if (!hasApiCredentials()) {
    testInfo.skip(true, "Set ADC_MAKER_* and ADC_CHECKER_* in .env. Maker and Checker must be different users.");
  }
  const up = await pingApi(request);
  if (!up) {
    testInfo.skip(true, "ADC API is not reachable. Start the backend and set ADC_API_BASE_URL.");
  }
}

export async function skipUnlessUiReady(request: APIRequestContext, testInfo: TestInfo): Promise<void> {
  await skipUnlessApiReady(request, testInfo);
  const up = await pingUi(request);
  if (!up) {
    testInfo.skip(true, "ADC frontend is not reachable. Start it and set ADC_UI_BASE_URL.");
  }
}

export function annotateDatabase(testInfo: TestInfo): void {
  if (!hasDatabaseConfig()) {
    testInfo.annotations.push({
      type: "db",
      description: "Database checks skipped: set ADC_DB_URL or Oracle credentials in .env.",
    });
  }
}
