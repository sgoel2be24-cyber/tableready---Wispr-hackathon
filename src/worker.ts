/// <reference lib="webworker" />
import { Session } from "./session";
const session = new Session();
self.onmessage = async (event: MessageEvent) => {
  const { id, method, args } = event.data;
  try {
    const handler = session[method as keyof Session];
    if (typeof handler !== "function")
      throw new Error("Unknown worker request.");
    const result = await (handler as (...args: unknown[]) => unknown).apply(
      session,
      args,
    );
    if (result instanceof Uint8Array)
      self.postMessage({ id, result }, [result.buffer]);
    else self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({
      id,
      error:
        error instanceof Error
          ? error.message
          : "The file could not be processed.",
    });
  }
};
