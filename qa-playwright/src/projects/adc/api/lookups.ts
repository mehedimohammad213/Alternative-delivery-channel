import type { APIRequestContext } from "@playwright/test";
import { callApi } from "../../../core/http";

function itemsOf(json: any): any[] {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.items)) return json.items;
  if (Array.isArray(json?.events)) return json.events;
  return [];
}

export async function firstItem(
  request: APIRequestContext,
  token: string,
  path: string,
): Promise<any | undefined> {
  const result = await callApi(request, "GET", path, { token });
  if (result.status !== 200) return undefined;
  return itemsOf(result.json)[0];
}

export async function firstCode(
  request: APIRequestContext,
  token: string,
  path: string,
  field = "code",
): Promise<string | undefined> {
  const item = await firstItem(request, token, path);
  const value = item?.[field] ?? item?.id ?? item?.uuid;
  return value == null ? undefined : String(value);
}

export function todayDhaka(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

export function uniqueDigits(length: number): string {
  const raw = `${Date.now()}${Math.floor(Math.random() * 1000)}`.replace(/\D/g, "");
  return raw.slice(-length).padStart(length, "1");
}
