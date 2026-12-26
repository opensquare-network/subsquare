import dynamicPopup from "next-common/lib/dynamic/popup";
import { useState, createContext, useContext, useRef } from "react";
import { useVaultSignMessage } from "./useVaultSignMessage";

// Both popups import @polkadot/react-qr, which brings in a 600KB+ QR decoding
// library. This provider is mounted globally, so they have to be lazy loaded,
// otherwise every page pays for them on first load.
const VaultSignTxPopup = dynamicPopup(() =>
  import("next-common/components/polkadotVault/vaultSignTxPopup"),
);
const VaultSignMessagePopup = dynamicPopup(() =>
  import("next-common/components/polkadotVault/vaultSignMessagePopup"),
);

const VaultScanContext = createContext();
let qrId = 0;

export function VaultSignerProvider({ children }) {
  const [txOptions, setTxOptions] = useState(null);
  const activeTx = useRef(null);

  const {
    signMessage,
    isSigning,
    signingRequest,
    completeSignature,
    cancelSignature,
  } = useVaultSignMessage();

  return (
    <VaultScanContext.Provider
      value={{
        sendVaultTx: (data) => {
          // A second popup must not replace a pending scan and strand its caller.
          if (activeTx.current) {
            data.onError(
              new Error("A Vault transaction is already awaiting a signature"),
            );
            return;
          }
          activeTx.current = data;
          setTxOptions(data);
          ++qrId;
        },
        isSigning,
        signMessage,
      }}
    >
      {txOptions?.tx && (
        <VaultSignTxPopup
          key={qrId}
          qrId={qrId}
          {...txOptions}
          onClose={() => {
            if (activeTx.current !== txOptions) return;
            activeTx.current = null;
            setTxOptions(null);
          }}
        />
      )}

      {signingRequest && (
        <VaultSignMessagePopup
          {...signingRequest}
          onComplete={completeSignature}
          onCancel={cancelSignature}
        />
      )}

      {children}
    </VaultScanContext.Provider>
  );
}
export function useVaultSigner() {
  const context = useContext(VaultScanContext);
  return context;
}
