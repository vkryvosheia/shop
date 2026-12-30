export class ApiError extends Error {
  status: number
  /** The parsed JSON of the response, if there was any. */
  body: unknown

  constructor(
    status: number,
    message: string,
    options?: ErrorOptions & { body?: unknown },
  ) {
    super(message, options)
    this.name = 'ApiError'
    this.status = status
    this.body = options?.body
  }
}

async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    // An error from something other than our API, e.g. a proxy.
    return undefined
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response

  try {
    response = await fetch(path, options)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw error
    }

    throw new ApiError(
      0,
      error instanceof Error ? error.message : 'Network error',
      { cause: error },
    )
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `HTTP error! status: ${response.status}`,
      { body: await readBody(response) },
    )
  }

  // 204 No Content
  if (response.status === 204) {
    return undefined as T
  }

  return response.json()
}

export function apiGet<T>(path: string, options?: RequestInit): Promise<T> {
  return request<T>(path, options)
}

/** Sends a change. The data goes as JSON, except for FormData (files). */
export function apiSend<T>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  data?: unknown,
): Promise<T> {
  if (data === undefined || data instanceof FormData) {
    return request<T>(path, { method, body: data })
  }

  return request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}
