export class WorkerClient {
  private worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  private nextId = 0;
  private pending = new Map<
    number,
    { resolve: (v: any) => void; reject: (e: Error) => void }
  >();
  constructor() {
    this.worker.onmessage = ({ data }) => {
      const p = this.pending.get(data.id);
      if (!p) return;
      this.pending.delete(data.id);
      data.error ? p.reject(new Error(data.error)) : p.resolve(data.result);
    };
    this.worker.onerror = () => {
      for (const p of this.pending.values())
        p.reject(
          new Error(
            "The local processing worker stopped. Reload and open the file again.",
          ),
        );
      this.pending.clear();
    };
  }
  call<T>(method: string, ...args: unknown[]): Promise<T> {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, method, args });
    });
  }
  destroy() {
    this.worker.terminate();
    for (const p of this.pending.values())
      p.reject(new Error("Session closed."));
    this.pending.clear();
  }
}
