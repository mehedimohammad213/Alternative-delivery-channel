import type { APIRequestContext, APIResponse } from "@playwright/test";
import { adcEnv } from "./env";

export type Json = Record<string, unknown> | unknown[] | null;

export interface ApiResult {
  status: number;
  json: any;
  text: string;
  headers: Record<string, string>;
}

export function apiUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${adcEnv.apiBaseUrl}${suffix}`;
}

export async function readBody(response: APIResponse): Promise<{ json: any; text: string }> {
  const text = await response.text();
  if (!text) return { json: null, text };
  try {
    return { json: JSON.parse(text), text };
  } catch {
    return { json: text, text };
  }
}

export async function callApi(
  request: APIRequestContext,
  method: "GET" | "POST" | "PUT",
  path: string,
  options: { token?: string; data?: unknown } = {},
): Promise<ApiResult> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Device-ID": "qa-playwright",
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const response = await request.fetch(apiUrl(path), {
    method,
    headers,
    data: options.data === undefined ? undefined : options.data,
  });
  const body = await readBody(response);
  return {
    status: response.status(),
    json: body.json,
    text: body.text,
    headers: response.headers(),
  };
}

export async function callMultipart(
  request: APIRequestContext,
  method: "POST" | "PUT",
  path: string,
  fields: Record<string, string>,
  token?: string,
): Promise<ApiResult> {
  const headers: Record<string, string> = { "X-Device-ID": "qa-playwright" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await request.fetch(apiUrl(path), {
    method,
    headers,
    multipart: fields,
  });
  const body = await readBody(response);
  return {
    status: response.status(),
    json: body.json,
    text: body.text,
    headers: response.headers(),
  };
}

export async function pingApi(request: APIRequestContext): Promise<boolean> {
  try {
    const response = await request.get(apiUrl("/actuator/health"), { timeout: 5_000 });
    return response.ok();
  } catch {
    return false;
  }
}

export async function pingUi(request: APIRequestContext): Promise<boolean> {
  try {
    const response = await request.get(`${adcEnv.uiBaseUrl}/login`, { timeout: 5_000 });
    return response.ok();
  } catch {
    return false;
  }
}
