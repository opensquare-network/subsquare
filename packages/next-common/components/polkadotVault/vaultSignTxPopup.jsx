import Popup from "../popup/wrapper/Popup";
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { QrSigner } from "next-common/utils/qrSigner";
import { BN } from "@polkadot/util";
import {
  getFeeAssetMultiLocation,
  sendSubstrateTx,
} from "next-common/utils/sendTransaction";
import { CMD_HASH, CMD_MORTAL } from "./const";
import DisplayPayloadAndScanContent from "./displayPayloadAndScanContent";

export default function VaultSignTxPopup({
  tx,
  api,
  signerAddress,
  signal,
  qrId,
  onClose,
  onStarted,
  onError,
  onSubmitted,
  onInBlock,
  onFinalized,
  feeAssetLocation,
}) {
  const [signed, setSigned] = useState(false);
  const phase = useRef("idle");
  const genesisHash = api?.genesisHash;
  const [{ isQrHashed, qrAddress, qrPayload }, setQrState] = useState({});

  const qrSigner = useMemo(() => {
    if (!api?.registry) {
      return null;
    }
    return new QrSigner(api.registry, setQrState);
  }, [api]);

  const signAsyncOptions = useMemo(() => {
    if (!qrSigner) {
      return null;
    }
    return {
      assetId: feeAssetLocation
        ? getFeeAssetMultiLocation(feeAssetLocation)
        : undefined,
      feeAsset: null,
      nonce: -1,
      tip: new BN("0"),
      withSignedTransaction: true,
      signer: qrSigner,
    };
  }, [qrSigner, feeAssetLocation]);

  const startTransaction = useCallback(async () => {
    if (!signAsyncOptions || phase.current !== "idle") {
      return;
    }
    phase.current = "waiting";
    try {
      onStarted();
      await tx.signAsync(signerAddress, signAsyncOptions);
      if (phase.current === "cancelled") return;
      await sendSubstrateTx({
        tx,
        onSubmitted,
        onInBlock,
        onFinalized,
        onError,
      });
    } catch (error) {
      if (phase.current === "cancelled") return;
      onError(error);
      if (phase.current !== "scanned") onClose();
    }
  }, [
    signerAddress,
    onClose,
    onError,
    onFinalized,
    onInBlock,
    onStarted,
    onSubmitted,
    tx,
    signAsyncOptions,
  ]);

  const onQrSignedCallback = useCallback(
    ({ signature }) => {
      if (phase.current !== "waiting" || signal.aborted) return;
      phase.current = "scanned";
      qrSigner.resolveSignature?.({
        id: qrId,
        signature: signature,
      });
      setSigned(true);
      onClose?.();
    },
    [qrId, qrSigner, onClose, signal],
  );

  const cancel = useCallback(() => {
    if (phase.current === "scanned" || phase.current === "cancelled") return;
    phase.current = "cancelled";
    const error = new Error("Cancelled");
    qrSigner?.rejectSignature(error);
    onError(error);
    onClose();
  }, [qrSigner, onError, onClose]);

  useEffect(() => {
    if (signal.aborted) return cancel();
    signal.addEventListener("abort", cancel);
    startTransaction();
    return () => signal.removeEventListener("abort", cancel);
  }, [signal, cancel, startTransaction]);

  if (!tx || !genesisHash || signed || !qrAddress) {
    return null;
  }
  return (
    <Popup title="Authorize Transaction" onClose={cancel}>
      {qrAddress && (
        <div>
          <Qr
            qrAddress={qrAddress}
            isQrHashed={isQrHashed}
            genesisHash={genesisHash}
            qrPayload={qrPayload}
            onSignature={onQrSignedCallback}
          />
        </div>
      )}
    </Popup>
  );
}

function Qr({ qrAddress, genesisHash, isQrHashed, onSignature, qrPayload }) {
  const onScan = ({ signature }) => {
    if (signature) {
      onSignature({ signature });
    }
  };

  const onError = (error) => {
    console.error("QR scan error:", error);
  };

  return (
    <DisplayPayloadAndScanContent
      payloadParams={{
        address: qrAddress,
        cmd: isQrHashed ? CMD_HASH : CMD_MORTAL,
        payload: qrPayload,
        genesisHash,
      }}
      onScan={onScan}
      onError={onError}
    />
  );
}
