declare module "*.open-next/worker.js" {
  export const DOQueueHandler: unknown;
  export const DOShardedTagCache: unknown;

  const handler: {
    fetch(
      request: Request,
      env: unknown,
      ctx: { waitUntil(promise: Promise<unknown>): void },
    ): Promise<Response>;
  };

  export default handler;
}
