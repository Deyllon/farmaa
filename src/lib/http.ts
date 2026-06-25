export async function readJsonResponse<T>(response: Response): Promise<T | null> {
  try {
    const text = await response.text();
    if (!text.trim()) {
      return null;
    }

    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function readResponseErrorMessage(response: Response, fallback: string): Promise<string> {
  const payload = await readJsonResponse<{ error?: string }>(response);
  return payload?.error?.trim() || fallback;
}
