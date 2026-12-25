import type { APIRequestContext } from "@playwright/test";
import { adcEnv } from "./env";
import { callApi } from "./http";

export interface Session {
  username: string;
  accessToken: string;
  refreshToken: string;
  permissions: string[];
}

export async function login(
  request: APIRequestContext,
  username: string,
  password: string,
): Promise<Session> {
  const result = await callApi(request, "POST", "/api/v1/auth/login", {
    data: { username, password },
  });
  if (result.status !== 200 || !result.json?.tokens?.accessToken) {
    throw new Error(`Login failed for ${username} (${result.status}): ${result.text.slice(0, 300)}`);
  }
  if (result.json.requiresPasswordReset) {
    throw new Error(`${username} must set a new password first (first sign-in).`);
  }
  return {
    username: result.json.username ?? username,
    accessToken: result.json.tokens.accessToken,
    refreshToken: result.json.tokens.refreshToken,
    permissions: result.json.permissions ?? [],
  };
}

export async function loginMaker(request: APIRequestContext): Promise<Session> {
  return login(request, adcEnv.makerUsername, adcEnv.makerPassword);
}

export async function loginChecker(request: APIRequestContext): Promise<Session> {
  return login(request, adcEnv.checkerUsername, adcEnv.checkerPassword);
}

export async function logout(request: APIRequestContext, session: Session): Promise<void> {
  if (!session.refreshToken) return;
  await callApi(request, "POST", "/api/v1/auth/logout", {
    data: { refreshToken: session.refreshToken },
  });
}
