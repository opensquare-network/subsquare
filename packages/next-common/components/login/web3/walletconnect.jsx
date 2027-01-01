import { ArrowCircleLeft } from "@osn/icons/subsquare";
import {
  WalletGroupTitle,
  WalletOptionsWrapper,
} from "next-common/components/wallet/options/styled";
import WalletOption from "next-common/components/wallet/walletOption";
import { useWalletConnect } from "next-common/context/walletconnect";
import { useWalletConnectAccounts } from "next-common/hooks/connect/useWalletConnectAccounts";
import { useWeb3Login } from "next-common/hooks/connect/useWeb3Login";
import { useWeb3WalletView } from "next-common/hooks/connect/useWeb3WalletView";
import { toDataURL as QrcodeToDataURL } from "qrcode";
import { useEffect, useRef, useState } from "react";
import { useInterval } from "react-use";
import { Skeleton } from "next-common/components/skeleton";
import { useDispatch } from "react-redux";
import { newErrorToast } from "next-common/store/reducers/toastSlice";

const SIZE = 200;
const REFRESH_QRCODE_INTERVAL = 4 * 60 * 1000; // 4 minutes

export default function LoginWeb3WalletConnect() {
  const { setView } = useWeb3WalletView();
  const { connect, session } = useWalletConnect();
  const [error, setError] = useState(null);
  const [uri, setUri] = useState(null);
  const [web3Login] = useWeb3Login();
  const accounts = useWalletConnectAccounts();
  const loginSession = useRef(null);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (session) return;
    setUri(null);
    setError(null);

    return connect({
      onUri: setUri,
      onError: setError,
    });
  }, [connect, session, refreshCount]);

  function refresh() {
    setRefreshCount((count) => count + 1);
  }

  useInterval(
    refresh,
    uri && !session && !error ? REFRESH_QRCODE_INTERVAL : null,
  );

  useEffect(() => {
    if (
      !accounts?.length ||
      !session?.topic ||
      loginSession.current === session.topic
    ) {
      return;
    }
    loginSession.current = session.topic;
    const account = accounts[0];
    web3Login({
      account: { address: account.address },
      wallet: account.meta?.source,
    });
  }, [accounts, session?.topic, web3Login]);

  return (
    <WalletConnectQrCode
      uri={uri}
      error={error}
      onRetry={refresh}
      onError={setError}
      backTitle="Back to Substrate"
      onBack={() => setView("substrate")}
    />
  );
}

export function WalletConnectQrCode({
  uri,
  backTitle,
  onBack,
  error,
  onRetry,
  onError,
}) {
  const [qrCode, setQrCode] = useState(null);
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;
    setQrCode(null);
    if (uri) {
      QrcodeToDataURL(uri, { width: SIZE, height: SIZE, margin: 0 })
        .then((code) => {
          if (active) {
            setQrCode(code);
          }
        })
        .catch(() => {
          if (!active) return;
          const message = "Could not display the QR code. Please try again.";
          if (onError) onError(message);
          else dispatch(newErrorToast(message));
        });
    }
    return () => {
      active = false;
    };
  }, [uri, dispatch, onError]);

  return (
    <div>
      <WalletOptionsWrapper className="mb-6">
        <WalletOption
          installed
          logo={<ArrowCircleLeft className="text-textSecondary" />}
          title={backTitle}
          onClick={onBack}
        />
      </WalletOptionsWrapper>

      <WalletGroupTitle>Scan With Your Phone</WalletGroupTitle>

      <div className="flex justify-center">
        <div className="rounded-xl border border-neutral300 overflow-hidden p-4">
          <div style={{ width: SIZE, height: SIZE }}>
            {error ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center text14Medium">
                <p role="alert">{error}</p>
                <button
                  type="button"
                  className="text-theme500"
                  onClick={onRetry}
                >
                  Retry
                </button>
              </div>
            ) : qrCode ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrCode} alt="WalletConnect QR code" />
            ) : (
              <Skeleton className="w-full h-full rounded-lg" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
