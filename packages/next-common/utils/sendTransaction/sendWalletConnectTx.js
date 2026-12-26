import { noop } from "lodash-es";
import { watchTransaction } from "./sendSubstrateTx";

export async function sendWalletConnectTx({
  api,
  tx,
  signerAddress,
  feeAssetLocation,
  buildPayload = noop,
  signWcTx = noop,
  onStarted = noop,
  onInBlock = noop,
  onSubmitted = noop,
  onFinalized = noop,
  onError = noop,
}) {
  try {
    const payload = await buildPayload(tx, feeAssetLocation);
    onStarted();
    const { signature } = await signWcTx(payload);
    const rawPayload = api.registry.createType("ExtrinsicPayload", payload, {
      version: payload.version,
    });

    tx.addSignature(signerAddress, signature, rawPayload.toU8a());

    await watchTransaction((notify) => tx.send(notify), {
      onFinalized,
      onInBlock,
      onError,
      onSubmitted,
    });
  } catch (error) {
    onError(error);
  }

  return true;
}
