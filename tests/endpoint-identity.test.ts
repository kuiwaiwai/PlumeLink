import { afterEach, expect, it, vi } from "vitest";
import { checkEndpointIdentity } from "../apps/mobile/endpoint-identity";
const id = "a".repeat(24), tag = "b".repeat(64);
afterEach(() => vi.unstubAllGlobals());
function server(value: unknown, status = 200) {
  const fetcher = vi.fn(async () => new Response(JSON.stringify(value), { status }));
  vi.stubGlobal("fetch", fetcher); return fetcher;
}
it("establishes HTTPS trust without sending credentials before opening input", async () => {
  const fetcher = server({ service: "plumelink", version: 1, id, usbSession: tag });
  expect(await checkEndpointIdentity(id, tag, new AbortController().signal)).toBe("ready");
  expect(fetcher).toHaveBeenCalledWith("/api/identity", expect.objectContaining({ credentials: "omit", redirect: "error", cache: "no-store" }));
  expect(fetcher.mock.calls[0]).not.toContain("Authorization");
});
it("reports changed identity or expired USB capability before authentication", async () => {
  server({ service: "plumelink", version: 1, id: "c".repeat(24), usbSession: tag });
  expect(await checkEndpointIdentity(id, tag, new AbortController().signal)).toBe("changed");
  server({ service: "plumelink", version: 1, id, usbSession: "d".repeat(64) });
  expect(await checkEndpointIdentity(id, tag, new AbortController().signal)).toBe("expired");
  expect(await checkEndpointIdentity(id, "", new AbortController().signal)).toBe("ready");
});
it.each([{ service: "other", version: 1, id }, { service: "plumelink", version: "1", id }, null])("rejects unrelated or malformed services", async value => {
  server(value); await expect(checkEndpointIdentity(id, "", new AbortController().signal)).rejects.toThrow();
});
it("bounds streamed responses even without a content length", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("x".repeat(1025))));
  await expect(checkEndpointIdentity(id, "", new AbortController().signal)).rejects.toThrow("too large");
});
