import openNext from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";

type WorkerEnv = {
  EDGE_CACHE?: string;
};

type WorkerContext = {
  waitUntil(promise: Promise<unknown>): void;
};

const TTL_SECONDS = 900;
const BYPASS_PREFIXES = ["/api/", "/v1/", "/_next/", "/cdn-cgi/"];

function shouldCache(request: Request, url: URL): boolean {
  if (request.method !== "GET") return false;
  if (url.searchParams.has("_rsc")) return false;
  if (request.headers.get("rsc") === "1") return false;
  if (request.headers.has("cookie")) return false;
  if (request.headers.has("authorization")) return false;
  if (!(request.headers.get("accept") ?? "").includes("text/html")) return false;
  if (BYPASS_PREFIXES.some((p) => url.pathname.startsWith(p))) return false;
  return true;
}

const worker = {
  async fetch(request: Request, env: WorkerEnv, ctx: WorkerContext): Promise<Response> {
    if (env.EDGE_CACHE === "off") return openNext.fetch(request, env, ctx);

    const url = new URL(request.url);
    const withHeader = (res: Response, value: string) => {
      const out = new Response(res.body, res);
      out.headers.set("X-Edge-Cache", value);
      return out;
    };

    if (!shouldCache(request, url)) {
      return withHeader(await openNext.fetch(request, env, ctx), "bypass");
    }

    const cache = (caches as unknown as { default: Cache }).default;
    const key = new Request(url.toString(), { method: "GET" });
    const hit = await cache.match(key);
    if (hit) return withHeader(hit, "hit");

    const res = await openNext.fetch(request, env, ctx);
    if (res.status !== 200 || res.headers.has("set-cookie")) {
      return withHeader(res, "miss-uncacheable");
    }

    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", `public, max-age=0, s-maxage=${TTL_SECONDS}, stale-while-revalidate=60`);
    out.headers.delete("set-cookie");
    out.headers.delete("vary");
    out.headers.set("X-Edge-Cache", "miss");
    ctx.waitUntil(cache.put(key, out.clone()));
    return out;
  },
};

export default worker;
