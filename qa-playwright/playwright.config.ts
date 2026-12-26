import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, ".env") });

const uiBaseUrl = process.env.ADC_UI_BASE_URL || "http://localhost:3000";

export default defineConfig({
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
  ],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "adc-api",
      testDir: "./tests/adc-api",
    },
    {
      name: "adc-ui",
      testDir: "./tests/adc-ui",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: uiBaseUrl,
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
});
