// Decoding every preimage of the list in one go keeps the main thread busy
// for as long as it takes, which is noticeable on a list of hundreds of
// preimages. Decoding in slices keeps the page responsive while it loads.
const DECODE_TIME_SLICE = 8;

function yieldToMainThread() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function decodeInSlices(preimages, decode) {
  const decoded = [];
  let sliceEnd = performance.now() + DECODE_TIME_SLICE;

  for (const preimage of preimages) {
    decoded.push(await decode(preimage));

    if (performance.now() >= sliceEnd) {
      await yieldToMainThread();
      sliceEnd = performance.now() + DECODE_TIME_SLICE;
    }
  }

  return decoded;
}
