import { decodeCallTreeWithInfo } from "../callDecoder/decoder.mjs";

// Sources are lazy so a successful decode never opens a fallback connection.
export async function decodePreimageCall(bytes, sources, signal) {
  let lastError;
  for (const loadMetadata of sources) {
    signal?.throwIfAborted();
    try {
      const metadata = await loadMetadata();
      signal?.throwIfAborted();
      if (metadata) return decodeCallTreeWithInfo(bytes, metadata);
    } catch (error) {
      signal?.throwIfAborted();
      lastError = error;
    }
  }
  if (lastError) throw lastError;
  return null;
}
