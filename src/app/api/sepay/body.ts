// Apply the same size limit for chunked requests as for requests with Content-Length.
export async function readCallback(req: Request) {
  if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return 415;
  const reader = req.body?.getReader();
  if (!reader) return 400;
  const buffer = new Uint8Array(32768);
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > buffer.length) {
      await reader.cancel();
      return 413;
    }
    buffer.set(value, length);
    length += value.length;
  }
  return buffer.subarray(0, length);
}
