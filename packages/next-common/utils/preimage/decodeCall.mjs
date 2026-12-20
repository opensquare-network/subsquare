import { decodeCallTreeWithInfo } from "../callDecoder/decoder.mjs";
import { TextPreimageError } from "../callDecoder/payloadText.mjs";

// Sources are lazy so a successful decode never opens a fallback connection.
export async function decodePreimageCall(bytes, sources, signal) {
  let lastError;
  for (const [index, loadMetadata] of sources.entries()) {
    signal?.throwIfAborted();
    try {
      const metadata = await loadMetadata();
      signal?.throwIfAborted();
      if (!metadata) continue;
      return { ...decodeCallTreeWithInfo(bytes, metadata), sourceIndex: index };
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof TextPreimageError) throw error;
      lastError = error;
    }
  }
  if (lastError) throw lastError;
  return null;
}
