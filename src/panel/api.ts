export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; fields?: Record<string, string> };
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const isForm = body instanceof FormData;
  const init: RequestInit = {
    method,
    credentials: 'same-origin',
    headers: body !== undefined && !isForm ? { 'content-type': 'application/json' } : undefined,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    signal,
  };
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError(0, 'network', 'Sem conexão com o servidor. Confira a internet e tente de novo.');
  }
  const json = (await response.json().catch(() => ({}))) as ErrorBody & T;
  signal?.throwIfAborted();
  if (!response.ok) {
    const e = json.error ?? {};
    const fields = e.fields ?? (e.field ? { [e.field]: e.message ?? '' } : {});
    throw new ApiError(response.status, e.code ?? 'error', e.message ?? 'Algo deu errado. Tente de novo.', fields);
  }
  return json;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, form),
};
