/// <reference types="vite/client" />

type WorkerMessage =
  | {
      type: "open";
      url: string;
      options: {
        maxFileSize?: number;
        maxPageSize: number;
        cacheSize: number;
        timeout: number;
      };
    }
  | { type: "query"; sql: string };

type WorkerResponse = { id: number; result?: unknown; error?: string };

export async function createVfsDbWorker(url: string) {
  let size: number | undefined;
  let created: number | string | undefined;

  try {
    const response = await fetch(`${url}.json`, { cache: "no-cache" });
    if (response.ok) {
      const manifest: { size?: unknown; created?: unknown } = await response.json();
      if (
        typeof manifest.size === "number" &&
        Number.isSafeInteger(manifest.size) &&
        manifest.size > 0
      ) {
        size = manifest.size;
      }
      if (typeof manifest.created === "number" || typeof manifest.created === "string") {
        created = manifest.created;
      }
    }
  } catch {
    // Let the VFS determine the file size with HEAD and a range request.
  }

  const databaseUrl = new URL(url, window.location.href);
  if (created !== undefined) databaseUrl.searchParams.set("v", String(created));

  const worker = new Worker(new URL("./sqlite.worker.ts", import.meta.url), {
    type: "module",
  });
  let nextId = 0;
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();

  worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);
    if (event.data.error) request.reject(new Error(event.data.error));
    else request.resolve(event.data.result);
  });

  worker.addEventListener("error", (event) => {
    const error = new Error(event.message || "SQLite worker failed");
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  });

  const request = <T>(message: WorkerMessage): Promise<T> => {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ ...message, id });
    });
  };

  try {
    await request({
      type: "open",
      url: databaseUrl.href,
      options: {
        ...(size === undefined ? {} : { maxFileSize: size }),
        maxPageSize: 65536,
        cacheSize: 32768,
        timeout: 60000,
      },
    });
  } catch (error) {
    worker.terminate();
    throw error;
  }

  return {
    db: {
      query: (sql: string) => request<Record<string, unknown>[]>({ type: "query", sql }),
    },
  };
}
