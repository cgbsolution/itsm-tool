import { describe, expect, it, vi } from "vitest"
import { isConnectionError, withConnectRetry } from "@/lib/db/retry"

const poolerFull = () =>
  Object.assign(new Error("(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15"), { code: "XX000" })

describe("isConnectionError", () => {
  it("recognises a full pooler and dropped connections", () => {
    expect(isConnectionError(poolerFull())).toBe(true)
    expect(isConnectionError(new Error("Connection terminated unexpectedly"))).toBe(true)
    for (const code of ["ECONNRESET", "53300", "57P01"]) expect(isConnectionError(Object.assign(new Error("x"), { code }))).toBe(true)
  })

  it("does not match errors in the SQL or other values", () => {
    for (const code of ["23505", "42P01", "22P02", "40001", "XX000"]) {
      expect(isConnectionError(Object.assign(new Error("boom"), { code }))).toBe(false)
    }
    for (const value of [null, undefined, "ECONNRESET", {}]) expect(isConnectionError(value)).toBe(false)
  })
})

describe("withConnectRetry", () => {
  it("retries a full pooler until a connection is free", async () => {
    const connect = vi.fn().mockRejectedValueOnce(poolerFull()).mockRejectedValueOnce(poolerFull()).mockResolvedValue("client")
    const onRetry = vi.fn()
    expect(await withConnectRetry(connect, onRetry, [1, 1, 1])).toBe("client")
    expect(connect).toHaveBeenCalledTimes(3)
    expect(onRetry.mock.calls.map(([, attempt]) => attempt)).toEqual([1, 2])
  })

  it("gives up after the last delay", async () => {
    const connect = vi.fn().mockImplementation(() => Promise.reject(poolerFull()))
    await expect(withConnectRetry(connect, undefined, [1, 1])).rejects.toThrow(/EMAXCONNSESSION/)
    expect(connect).toHaveBeenCalledTimes(3)
  })

  it("does not retry other errors", async () => {
    const connect = vi.fn().mockRejectedValue(Object.assign(new Error("password authentication failed"), { code: "28P01" }))
    await expect(withConnectRetry(connect, undefined, [1, 1])).rejects.toThrow(/password/)
    expect(connect).toHaveBeenCalledTimes(1)
  })
})
