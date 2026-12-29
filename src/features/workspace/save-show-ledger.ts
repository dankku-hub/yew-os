const transientConnectionCodes = new Set([
  "ECONNRESET", "ETIMEDOUT", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT",
]);

export function connectionInterrupted(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && typeof error.code === "string" && transientConnectionCodes.has(error.code)) {
    return true;
  }
  return "cause" in error && typeof error.cause === "object" && error.cause !== null &&
    "code" in error.cause && typeof error.cause.code === "string" &&
    transientConnectionCodes.has(error.cause.code);
}

export async function saveShowLedger<T>(write: () => PromiseLike<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (!connectionInterrupted(error)) throw error;
    // The ledger patch replaces the same values even if the first response was lost.
    return await write();
  }
}
