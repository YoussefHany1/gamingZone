import { describe, expect, it, vi } from "vitest";

vi.mock("@/src/constants/config", () => ({
  SERVER_URL: "https://example.test",
}));

const getBackendIdToken = vi.fn(async () => null);
vi.mock("./authToken", () => ({
  getBackendIdToken: (...args: unknown[]) => getBackendIdToken(...args),
}));

import apiClient from "./client";

type NormalizedError = Error & { status?: number; data?: unknown };

async function expectNormalized(promise: Promise<unknown>): Promise<NormalizedError> {
  try {
    await promise;
  } catch (err) {
    return err as NormalizedError;
  }
  throw new Error("expected the request to reject");
}

describe("api client", () => {
  it("uses the configured base URL, timeout and JSON headers", () => {
    expect(apiClient.defaults.baseURL).toBe("https://example.test");
    expect(apiClient.defaults.timeout).toBe(10_000);
    expect(apiClient.defaults.headers["Content-Type"]).toBe("application/json");
    expect(apiClient.defaults.headers.Accept).toBe("application/json");
  });

  it("passes successful responses through untouched", async () => {
    const payload = { ok: true };
    apiClient.defaults.adapter = async (config) => ({
      data: payload,
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    });
    await expect(apiClient.get("/ping")).resolves.toMatchObject({ data: payload, status: 200 });
  });

  it("normalizes server errors with status, url and body preserved", async () => {
    apiClient.defaults.adapter = async (config) => {
      const err = new Error("Request failed") as Error & {
        config?: unknown;
        response?: unknown;
        request?: unknown;
      };
      err.config = config;
      err.response = { status: 503, data: { error: "down" }, statusText: "", headers: {}, config };
      throw err;
    };
    const err = await expectNormalized(apiClient.get("/games"));
    expect(err.message).toBe("Server error 503: /games");
    expect(err.status).toBe(503);
    expect(err.data).toEqual({ error: "down" });
  });

  it("normalizes distinct server statuses distinctly (401 vs 404)", async () => {
    for (const status of [401, 404]) {
      apiClient.defaults.adapter = async (config) => {
        const err = new Error("Request failed") as Error & {
          config?: unknown;
          response?: unknown;
        };
        err.config = config;
        err.response = { status, data: null, statusText: "", headers: {}, config };
        throw err;
      };
      const err = await expectNormalized(apiClient.get("/me"));
      expect(err.status).toBe(status);
      expect(err.message).toContain(String(status));
    }
  });

  it("normalizes no-response failures as status 0 network errors", async () => {
    apiClient.defaults.adapter = async (config) => {
      const err = new Error("Network Error") as Error & {
        config?: unknown;
        request?: unknown;
      };
      err.config = config;
      err.request = {};
      throw err;
    };
    const err = await expectNormalized(apiClient.get("/games"));
    expect(err.message).toBe("Network error — check your connection.");
    expect(err.status).toBe(0);
  });

  it("rethrows errors with neither response nor request unchanged", async () => {
    const original = new Error("setup exploded");
    apiClient.defaults.adapter = async () => {
      throw original;
    };
    await expect(apiClient.get("/x")).rejects.toBe(original);
  });
});
