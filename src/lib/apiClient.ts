export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "REQUEST_FAILED") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Sends a typed JSON POST request with an AbortController timeout guard.
 */
export async function postJson<TResponse>(
  url: string,
  payload: unknown,
  timeoutMs = 22_000
): Promise<TResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };

    if (!res.ok) {
      throw new ApiClientError(
        data.error || `Request failed with status ${res.status}.`,
        res.status,
        data.code || "UPSTREAM_ERROR"
      );
    }

    return data as TResponse;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if ((err as Error)?.name === "AbortError") {
      throw new ApiClientError(
        "Request timed out waiting for server response.",
        504,
        "TIMEOUT"
      );
    }
    throw new ApiClientError(
      `Network error contacting ${url}. Verify the server is running.`,
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }
}
