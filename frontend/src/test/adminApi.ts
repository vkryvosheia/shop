import { vi } from 'vitest'

type Reply = (body: unknown) => Response | Promise<Response>

/**
 * Replaces fetch with replies by "METHOD url". Any other request fails the
 * test. The summary that every admin page loads has a default reply.
 */
export function stubAdminApi(replies: Record<string, Reply>) {
  const all: Record<string, Reply> = {
    'GET /api/admin/summary': () =>
      Response.json({ products: 93, hidden_products: 6, categories: 3 }),
    ...replies,
  }
  const requests: { request: string; body: unknown }[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: RequestInit = {}) => {
      const request = `${options.method ?? 'GET'} ${url}`
      const body: unknown =
        typeof options.body === 'string'
          ? JSON.parse(options.body)
          : options.body
      requests.push({ request, body })
      const reply = all[request]
      if (!reply) {
        throw new Error(`Unexpected request: ${request}`)
      }
      return reply(body)
    }),
  )

  return {
    /** The bodies sent to one endpoint, e.g. "PATCH /api/admin/products/1". */
    sentTo: (request: string) =>
      requests.filter((sent) => sent.request === request).map((s) => s.body),
  }
}

/** A reply that waits until `send` is called. */
export function delayedReply() {
  let send: (response: Response) => void = () => {}
  const response = new Promise<Response>((resolve) => {
    send = resolve
  })
  return { reply: () => response, send: (value: Response) => send(value) }
}
