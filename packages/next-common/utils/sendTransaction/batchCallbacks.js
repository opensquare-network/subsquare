function isPartial(error) {
  return error?.outcome === "interrupted" || error?.outcome === "partial";
}

// A refresh can unmount the signer popup. Defer it until the last inclusion
// or until the sequence stops, including dismissal between signatures.
export function batchCallbacks(refresh, onSuccess) {
  const onAbort = (event) => {
    // A partial receipt refreshes via onTxError, even after dismissal.
    if (!isPartial(event.target.reason)) refresh?.();
  };
  return {
    onInBlock({ hasMore, signal, hasPendingApproval } = {}) {
      if (hasMore && !signal.aborted) {
        signal.addEventListener("abort", onAbort, { once: true });
        return;
      }
      signal?.removeEventListener("abort", onAbort);
      refresh?.();
      if (!hasMore && !hasPendingApproval && !signal?.aborted) onSuccess?.();
    },
    onTxError(error) {
      if (isPartial(error)) refresh?.();
    },
  };
}
