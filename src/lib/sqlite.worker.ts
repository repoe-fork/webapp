import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import { installSyncHttpVfs } from "sqlite-minimal-httpvfs";

type OpenRequest = {
  id: number;
  type: "open";
  url: string;
  options: {
    maxFileSize?: number;
    maxPageSize: number;
    cacheSize: number;
    timeout: number;
  };
};

type QueryRequest = { id: number; type: "query"; sql: string };
type WorkerRequest = OpenRequest | QueryRequest;
type WorkerResponse = { id: number; result?: unknown; error?: string };

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse): void;
};

const workerScope = self as unknown as WorkerScope;
let db: any;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

workerScope.onmessage = async ({ data }) => {
  try {
    if (data.type === "open") {
      const sqlite3 = await sqlite3InitModule();
      installSyncHttpVfs(sqlite3, data.options);
      db = new sqlite3.oo1.DB({ filename: data.url, flags: "r", vfs: "http" });
      workerScope.postMessage({ id: data.id, result: true });
      return;
    }

    if (!db) throw new Error("SQLite database is not open");
    const rows = db.exec({
      sql: data.sql,
      rowMode: "object",
      returnValue: "resultRows",
    });
    workerScope.postMessage({ id: data.id, result: rows });
  } catch (error) {
    workerScope.postMessage({ id: data.id, error: errorMessage(error) });
  }
};