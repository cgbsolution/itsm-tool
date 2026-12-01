/** Which database errors mean "no usable connection", and retrying only those. */

const CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "08000", // connection_exception
  "08001", // sqlclient_unable_to_establish_sqlconnection
  "08003", // connection_does_not_exist
  "08006", // connection_failure
  "53300", // too_many_connections
  "57P01", // admin_shutdown (the server closed the connection)
  "57P03", // cannot_connect_now
])

/** A full pooler, or a connection that was refused or dropped. Never an error in the SQL itself. */
export function isConnectionError(err: unknown): boolean {
  const e = err as { code?: unknown; message?: unknown } | null
  if (typeof e?.code === "string" && CODES.has(e.code)) return true
  // Supabase's pooler reports "(EMAXCONNSESSION) max clients reached…" as XX000; pg has no code for a dropped connection
  return typeof e?.message === "string" && /\(EMAXCONN|max clients reached|connection terminated/i.test(e.message)
}

const DELAYS_MS = [100, 300, 700, 1500]
const GIVE_UP_AFTER_MS = 6000

/** Calls `connect` again after a connection error, for a few seconds at most. */
export async function withConnectRetry<T>(
  connect: () => Promise<T>,
  onRetry?: (err: unknown, attempt: number) => void,
  delays: readonly number[] = DELAYS_MS
): Promise<T> {
  const started = Date.now()
  for (let attempt = 0; ; attempt++) {
    try {
      return await connect()
    } catch (err) {
      if (attempt >= delays.length || !isConnectionError(err) || Date.now() - started > GIVE_UP_AFTER_MS) throw err
      onRetry?.(err, attempt + 1)
      // spread retries out so waiting copies do not all come back at once
      await new Promise((resolve) => setTimeout(resolve, delays[attempt] * (0.5 + Math.random() / 2)))
    }
  }
}
