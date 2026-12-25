import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function read(name: string, fallback = ""): string {
  return (process.env[name] ?? fallback).trim();
}

export const adcEnv = {
  apiBaseUrl: read("ADC_API_BASE_URL", "http://localhost:8085/adc-admin").replace(/\/+$/, ""),
  uiBaseUrl: read("ADC_UI_BASE_URL", "http://localhost:3000").replace(/\/+$/, ""),
  makerUsername: read("ADC_MAKER_USERNAME"),
  makerPassword: read("ADC_MAKER_PASSWORD"),
  checkerUsername: read("ADC_CHECKER_USERNAME"),
  checkerPassword: read("ADC_CHECKER_PASSWORD"),
  dbType: (read("ADC_DB_TYPE", "postgres").toLowerCase() === "oracle" ? "oracle" : "postgres") as
    | "postgres"
    | "oracle",
  dbUrl: read("ADC_DB_URL"),
  dbUser: read("ADC_DB_USER"),
  dbPassword: read("ADC_DB_PASSWORD"),
  dbConnectString: read("ADC_DB_CONNECT_STRING"),
  recoveryMethod: read("ADC_RECOVERY_METHOD", "EMAIL"),
  recoveryContact: read("ADC_RECOVERY_CONTACT"),
  recoveryOtp: read("ADC_RECOVERY_OTP"),
  firstLoginUsername: read("ADC_FIRST_LOGIN_USERNAME"),
  firstLoginPassword: read("ADC_FIRST_LOGIN_PASSWORD"),
  firstLoginNewPassword: read("ADC_FIRST_LOGIN_NEW_PASSWORD"),
};

export function hasApiCredentials(): boolean {
  return Boolean(
    adcEnv.makerUsername &&
      adcEnv.makerPassword &&
      adcEnv.checkerUsername &&
      adcEnv.checkerPassword &&
      adcEnv.makerUsername !== adcEnv.checkerUsername,
  );
}

export function hasDatabaseConfig(): boolean {
  if (adcEnv.dbType === "oracle") {
    return Boolean(adcEnv.dbUser && adcEnv.dbPassword && adcEnv.dbConnectString);
  }
  return Boolean(adcEnv.dbUrl);
}
