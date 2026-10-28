// FileReader can be aborted when an OS permission prompt or cloud-backed file
// leaves a local read pending. Blob.arrayBuffer() provides no cancellation hook.
export function readLocalCsv(
  file: File,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const cleanup = () => signal.removeEventListener("abort", abort);
    const cancelled = () =>
      new DOMException("File opening cancelled.", "AbortError");
    const abort = () => {
      reader.abort();
      cleanup();
      reject(cancelled());
    };
    reader.onload = () => {
      cleanup();
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else
        reject(
          new Error(
            "The file could not be read. Choose a local CSV and try again.",
          ),
        );
    };
    reader.onerror = () => {
      cleanup();
      reject(
        new Error(
          "The file could not be read. Download it to this device and try again.",
        ),
      );
    };
    reader.onabort = () => {
      cleanup();
      reject(cancelled());
    };
    if (signal.aborted) {
      reject(cancelled());
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    reader.readAsArrayBuffer(file);
  });
}
