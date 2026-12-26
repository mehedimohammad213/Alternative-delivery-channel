import { expect, type APIRequestContext } from "@playwright/test";
import { callApi, callMultipart, type ApiResult } from "../../../core/http";

export function omitField(body: Record<string, unknown>, field: string): Record<string, unknown> {
  const next = { ...body };
  delete next[field];
  return next;
}

export function withField(body: Record<string, unknown>, field: string, value: unknown): Record<string, unknown> {
  return { ...body, [field]: value };
}

export function expectRefused(result: ApiResult, rule: string): void {
  expect([400, 422], `${rule} should be refused, got ${result.status}: ${result.text}`).toContain(result.status);
}

export function expectDuplicate(result: ApiResult, rule: string): void {
  expect(result.status, `${rule} should be refused as a duplicate, got ${result.status}: ${result.text}`).toBe(409);
}

export async function postJson(
  request: APIRequestContext,
  token: string,
  path: string,
  data: unknown,
): Promise<ApiResult> {
  return callApi(request, "POST", path, { token, data });
}

export async function rejectQuietly(
  request: APIRequestContext,
  token: string,
  path: string,
): Promise<void> {
  await callApi(request, "POST", path, {
    token,
    data: { remarks: "Cleanup by qa-playwright field rules" },
  });
}

export async function expectMissingFieldsRefused(
  request: APIRequestContext,
  token: string,
  path: string,
  validBody: Record<string, unknown>,
  fields: Array<{ field: string; empty?: unknown }>,
): Promise<void> {
  for (const item of fields) {
    const missing = omitField(validBody, item.field);
    expectRefused(await postJson(request, token, path, missing), `${path} missing ${item.field}`);
    if ("empty" in item) {
      expectRefused(
        await postJson(request, token, path, withField(validBody, item.field, item.empty)),
        `${path} empty ${item.field}`,
      );
    }
  }
}

export async function expectMissingMultipartRefused(
  request: APIRequestContext,
  token: string,
  path: string,
  validBody: Record<string, string>,
  fields: string[],
): Promise<void> {
  for (const field of fields) {
    const missing = { ...validBody };
    delete missing[field];
    expectRefused(await callMultipart(request, "POST", path, missing, token), `${path} missing ${field}`);
    expectRefused(
      await callMultipart(request, "POST", path, { ...validBody, [field]: "" }, token),
      `${path} empty ${field}`,
    );
  }
}
