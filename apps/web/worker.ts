import { default as handler } from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";

type WorkerContext = {
  waitUntil(promise: Promise<unknown>): void;
};

const CACHEABLE_PATH = /^\/(en|ar)$|^\/(en|ar)\/(games|news)(\/.*)?$/;

function isCacheable(request: Request): boolean {
  if (request.method !== "GET") return false;
  if (request.headers.has("Cookie")) return false;
  if (request.headers.has("RSC")) return false;

  const url = new URL(request.url);
  if (url.searchParams.has("_rsc")) return false;

  return CACHEABLE_PATH.test(url.pathname);
}

const worker = {
  async fetch(request: Request, env: unknown, ctx: WorkerContext) {
    if (!isCacheable(request)) {
      return handler.fetch(request, env, ctx);
    }

    const cache = (caches as unknown as { default: Cache }).default;
    const cacheKey = new Request(request.url);
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const response = await handler.fetch(request, env, ctx);
    const cacheControl = response.headers.get("cache-control") ?? "";

    if (
      response.status === 200 &&
      /s-maxage/i.test(cacheControl) &&
      !response.headers.has("set-cookie")
    ) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }

    return response;
  },
};

export default worker;
