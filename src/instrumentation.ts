import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");

    // Players are told their address is erased on time, so it must not wait for the next visit.
    const { galleryLog } = await import("./server/links");
    await galleryLog.prune();
    setInterval(() => void galleryLog.prune(), 60 * 60_000).unref();
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
