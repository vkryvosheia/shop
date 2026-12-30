import { ApiError } from '../api/client'

type FieldMessage = { field: string; message: string }

/** Reads a 422 response, e.g. { loc: ["body", "slug"], msg: "This URL…" }. */
function readMessages(error: unknown): FieldMessage[] {
  if (!(error instanceof ApiError) || error.status !== 422) {
    return []
  }

  const { detail } = (error.body ?? {}) as { detail?: unknown }
  if (!Array.isArray(detail)) {
    return []
  }

  return (detail as { loc: string[]; msg: string }[]).map(({ loc, msg }) => ({
    field: loc[1],
    message: msg,
  }))
}

/** The errors by field name. Only the first one of each field is kept. */
export function getFieldErrors(error: unknown): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const { field, message } of readMessages(error)) {
    errors[field] ??= message
  }
  return errors
}

/** All the errors, for controls where one field can have several. */
export function getErrorMessages(error: unknown): string[] {
  return readMessages(error).map(({ message }) => message)
}
