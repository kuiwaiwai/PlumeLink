export async function checkEndpointIdentity(identity: string, usbTag: string, signal: AbortSignal): Promise<"ready" | "changed" | "expired"> {
  const response = await fetch("/api/identity", { signal, cache: "no-store", credentials: "omit", redirect: "error" });
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > 1024) throw new Error("Invalid identity response");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      length += next.value.length;
      if (length > 1024) throw new Error("Identity response too large");
      chunks.push(next.value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || typeof data !== "object") throw new Error("Invalid identity response");
  const record = data as { service?: unknown; version?: unknown; id?: unknown; usbSession?: unknown };
  if (record.service !== "plumelink" || record.version !== 1 || typeof record.id !== "string" || !/^[a-f0-9]{24}$/.test(record.id)) throw new Error("Invalid identity response");
  if (record.id !== identity) return "changed";
  if (usbTag && record.usbSession !== usbTag) return "expired";
  return "ready";
}
