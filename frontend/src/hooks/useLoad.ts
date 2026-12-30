import { useEffect, useEffectEvent, useState } from 'react'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; error: unknown }

export type LoadActions<T> = {
  /** Loads again. The current data stays until the new data arrives. */
  reload: () => void
  /** Changes the loaded data in place, e.g. after saving a part of it. */
  updateData: (update: (data: T) => T) => void
}

/**
 * Loads data when the component mounts and again whenever `key` changes.
 * The key must name everything the request depends on.
 */
export function useLoad<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
): LoadState<T> & LoadActions<T> {
  const [result, setResult] = useState<{
    key: string
    state: LoadState<T>
  } | null>(null)
  const [reloads, setReloads] = useState(0)
  const onLoad = useEffectEvent(load)

  useEffect(() => {
    const controller = new AbortController()

    const finish = (state: LoadState<T>) => {
      if (!controller.signal.aborted) {
        setResult({ key, state })
      }
    }

    onLoad(controller.signal).then(
      (data) => finish({ status: 'ready', data }),
      (error: unknown) => finish({ status: 'error', error }),
    )

    return () => controller.abort()
  }, [key, reloads])

  const updateData = (update: (data: T) => T) =>
    setResult((current) =>
      current?.key === key && current.state.status === 'ready'
        ? { key, state: { status: 'ready', data: update(current.state.data) } }
        : current,
    )

  // Right after the key changes, the result still belongs to the previous
  // request and must not be shown.
  const state: LoadState<T> =
    result?.key === key ? result.state : { status: 'loading' }

  return {
    ...state,
    reload: () => setReloads((count) => count + 1),
    updateData,
  }
}
