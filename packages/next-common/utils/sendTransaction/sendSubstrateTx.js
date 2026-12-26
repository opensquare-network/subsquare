import { noop } from "lodash-es";
import parseTxResult from "./parseTxResult";

export { getDispatchError } from "./parseTxResult";

async function release(unsub) {
  try {
    await unsub?.();
  } catch (error) {
    console.error("Failed to unsubscribe from transaction status", error);
  }
}

export function createSendTxEventHandler({
  onFinalized = noop,
  onInBlock = noop,
  onError = noop,
  unsub = noop,
}) {
  let included = false;
  let finished = false;
  let blockHash = null;
  return (receipt) => {
    if (finished) return;
    const result = parseTxResult(receipt);
    if (result.type === "pending") return;
    const terminal = result.type === "error" || result.type === "finalized";
    finished = terminal;
    try {
      if (result.type === "error") return onError(result.error);
      blockHash = result.blockHash ?? blockHash;
      const data = { events: result.events, blockHash };
      if (!included) {
        included = true;
        onInBlock(data);
      }
      if (result.type === "finalized") onFinalized(data);
    } finally {
      if (terminal) release(unsub);
    }
  };
}

// The node can deliver a terminal status before send() returns its handle.
// Publish submission before the first successful receipt, never after failure.
export async function watchTransaction(
  start,
  { onSubmitted = noop, onInBlock = noop, onFinalized, onError = noop },
) {
  let stop,
    closed = false,
    submitted = false;
  function submit() {
    if (submitted) return;
    submitted = true;
    onSubmitted();
  }
  const notify = createSendTxEventHandler({
    onInBlock(data) {
      submit();
      onInBlock(data);
    },
    onFinalized,
    onError,
    unsub() {
      closed = true;
      return stop?.();
    },
  });
  try {
    stop = await start((result) => {
      if (!closed) notify(result);
    });
  } catch (error) {
    if (closed) return;
    closed = true;
    onError(error);
    return;
  }
  if (closed) await release(stop);
  else submit();
}

export function getFeeAssetMultiLocation(feeAssetLocation) {
  return feeAssetLocation?.V4 || feeAssetLocation?.V3 || feeAssetLocation;
}

export async function signAndSendSubstrateTx({
  api,
  tx,
  onStarted = noop,
  signerAddress,
  feeAssetLocation,
  ...callbacks
}) {
  return watchTransaction(async (notify) => {
    const account = await api.query.system.account(signerAddress);
    const signOptions = {
      nonce: account.nonce,
      withSignedTransaction: true,
    };
    if (feeAssetLocation) {
      signOptions.assetId = getFeeAssetMultiLocation(feeAssetLocation);
    }
    onStarted();
    return tx.signAndSend(signerAddress, signOptions, notify);
  }, callbacks);
}

export async function sendSubstrateTx({ tx, onStarted = noop, ...callbacks }) {
  return watchTransaction((notify) => {
    onStarted();
    return tx.send(notify);
  }, callbacks);
}
