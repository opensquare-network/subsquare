import { useContextApi } from "next-common/context/api";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useConnectedAccountContext } from "../connectedAccount";
import { useLocalStorage, useAsyncFn } from "react-use";
import { CACHE_KEY, CHAIN } from "next-common/utils/constants";
import { useDispatch } from "react-redux";
import {
  newErrorToast,
  newWarningToast,
} from "next-common/store/reducers/toastSlice";
import getChainSettings from "next-common/utils/consts/settings";
import WalletTypes from "next-common/utils/consts/walletTypes";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

const relayUrl = "wss://relay.walletconnect.com";

export const defaultWalletConnect = {
  /** @type {import('@walletconnect/universal-provider').default} */
  provider: null,
  /** @type {import('@walletconnect/types').SessionTypes.Struct} */
  session: null,
  disconnectLoading: false,
  prepare: () => Promise.resolve(),
  connect: () => Promise.resolve(),
  disconnect: () => Promise.resolve(),
  fetchAddresses: () => Promise.resolve([]),
  signWcMessage: () => Promise.resolve({ signature: "0x" }),
  signWcTx: () => Promise.resolve({ signature: "0x" }),
};

const WalletConnectContext = createContext(defaultWalletConnect);

export function useWalletConnect() {
  return useContext(WalletConnectContext);
}

async function initWalletConnectProvider() {
  const { description, wallets } = getChainSettings(CHAIN);
  if (wallets?.walletconnect === false) {
    return defaultWalletConnect.provider;
  }

  const { default: UniversalProvider } = await import(
    "@walletconnect/universal-provider"
  );
  return UniversalProvider.init({
    projectId,
    relayUrl,
    metadata: {
      name: "Subsquare",
      description,
      url: `https://${CHAIN}.subsquare.io`,
      icons: [`https://${CHAIN}.subsquare.io/favicon.ico`],
    },
  });
}

export default function WalletConnectProvider({ children }) {
  const dispatch = useDispatch();
  const { disconnect: disconnectAccount, connectedAccount } =
    useConnectedAccountContext();

  const api = useContextApi();
  const caip = api?.genesisHash.toHex().slice(2, 34);
  const chainId = caip ? `polkadot:${caip}` : null;
  const initialization = useRef(null);
  const [provider, setProvider] = useState(defaultWalletConnect.provider);
  const [session, setSession] = useState(defaultWalletConnect.session);
  const pendingConnection = useRef(null);
  const [cachedSession, setCachedSession] = useLocalStorage(
    CACHE_KEY.walletConnectSession,
    session,
  );
  const clearSession = useCallback(() => {
    setSession(null);
    setCachedSession(null);
  }, [setCachedSession, setSession]);

  const disconnectCombination = useCallback(async () => {
    clearSession();
    if (
      connectedAccount?.wallet === WalletTypes.WALLETCONNECT ||
      connectedAccount?.connectorId === "walletConnectUniversal"
    ) {
      await disconnectAccount();
    }
  }, [clearSession, connectedAccount, disconnectAccount]);

  // The QR screen and session restoration can mount together.
  const prepare = useCallback(() => {
    if (!initialization.current) {
      initialization.current = initWalletConnectProvider()
        .then(setProvider)
        .catch((error) => {
          initialization.current = null;
          dispatch(newErrorToast(error.message));
        });
    }

    return initialization.current;
  }, [dispatch]);

  useEffect(() => {
    if (!cachedSession) return;

    setSession(cachedSession);
    prepare();
  }, [cachedSession, prepare]);

  const connect = useCallback(async () => {
    if (!provider || !chainId) {
      return;
    }

    if (pendingConnection.current) {
      return await pendingConnection.current;
    }

    pendingConnection.current = new Promise((resolve) => {
      const onDisplayUri = (uri) => resolve({ uri });
      provider.once("display_uri", onDisplayUri);
      provider
        .connect({
          namespaces: {
            polkadot: {
              chains: [chainId],
              methods: ["polkadot_signTransaction", "polkadot_signMessage"],
              events: ["chainChanged", "accountsChanged"],
            },
          },
        })
        .then((approvedSession) => {
          setSession(approvedSession);
          setCachedSession(approvedSession);
          resolve();
        })
        .catch((error) => {
          dispatch(newWarningToast(error.message));
          resolve();
        })
        .finally(() => {
          provider.removeListener("display_uri", onDisplayUri);
        });
    }).finally(() => {
      pendingConnection.current = null;
    });
    return await pendingConnection.current;
  }, [chainId, provider, setCachedSession, dispatch]);

  const [{ loading: disconnectLoading }, disconnect] = useAsyncFn(async () => {
    if (!provider || !session) {
      await disconnectCombination();
      return;
    }

    try {
      const { getSdkError } = await import("@walletconnect/utils");
      await provider.client.disconnect({
        topic: session.topic,
        reason: getSdkError("USER_DISCONNECTED"),
      });
      await disconnectCombination();
    } catch (error) {
      console.error(error);
    }
  }, [provider, session, disconnectCombination]);

  const fetchAddresses = useCallback(async () => {
    if (!provider || !session || !caip) {
      return [];
    }

    const walletConnectAccounts = Object.values(session.namespaces || {})
      .map((namespace) => namespace.accounts)
      .flat();

    const filteredAccounts = walletConnectAccounts
      .filter((wcAccount) => {
        const [namespace, prefix] = wcAccount.split(":");
        return namespace === "polkadot" && prefix === caip;
      })
      .map((wcAccount) => {
        const address = wcAccount.split(":")[2];
        return address;
      });

    if (!filteredAccounts.length) {
      disconnectCombination();
    }

    return filteredAccounts;
  }, [provider, session, caip, disconnectCombination]);

  // Attempt to sign a message and receive a signature
  const signWcMessage = useCallback(
    async (params) => {
      if (!provider || !session) {
        return { signature: "0x" };
      }

      return await provider.client.request({
        chainId,
        topic: session.topic,
        request: {
          method: "polkadot_signMessage",
          params,
        },
      });
    },
    [chainId, provider, session],
  );

  // Attempt to sign a transaction and receive a signature
  const signWcTx = useCallback(
    async (payload) => {
      if (!provider || !session) {
        return { signature: "0x" };
      }

      return await provider.client.request({
        chainId,
        topic: session.topic,
        request: {
          method: "polkadot_signTransaction",
          params: {
            address: payload.address,
            transactionPayload: payload,
          },
        },
      });
    },
    [chainId, provider, session],
  );

  const onSessionExpire = useCallback(
    ({ topic }) => {
      if (topic !== session?.topic) {
        return;
      }
      dispatch(
        newErrorToast("Session expired, please connect to WalletConnect again"),
      );
      disconnectCombination();
    },
    [session?.topic, disconnectCombination, dispatch],
  );

  const onSessionDelete = useCallback(
    ({ topic }) => {
      if (topic !== session?.topic) {
        return;
      }
      dispatch(newErrorToast("The connection has been disconnected"));
      disconnectCombination();
    },
    [session?.topic, disconnectCombination, dispatch],
  );

  useEffect(() => {
    if (provider) {
      provider.on("disconnect", disconnectCombination);

      // if session expired, clear session and disconnect account
      // https://docs.reown.com/walletkit/best-practices#session-request-expiry
      provider.client.on("session_expire", onSessionExpire);
      provider.client.on("session_delete", onSessionDelete);
    }

    return () => {
      if (provider) {
        provider.off("disconnect", disconnectCombination);
        provider.client.off("session_expire", onSessionExpire);
        provider.client.off("session_delete", onSessionDelete);
      }
    };
  }, [disconnectCombination, onSessionExpire, onSessionDelete, provider]);

  // If web closed, mobile wallet do disconnect, next time open web, clear session and disconnect account
  useEffect(() => {
    if (provider && cachedSession) {
      try {
        const active = provider.client.session?.get(cachedSession.topic);
        if (!active) {
          disconnectCombination();
        }
      } catch (error) {
        disconnectCombination();
        console.error(error);
      }
    }
  }, [provider, cachedSession, disconnectCombination]);

  return (
    <WalletConnectContext.Provider
      value={{
        provider,
        session,
        prepare,
        connect,
        disconnect,
        fetchAddresses,
        signWcMessage,
        signWcTx,
        disconnectLoading,
      }}
    >
      {children}
    </WalletConnectContext.Provider>
  );
}
