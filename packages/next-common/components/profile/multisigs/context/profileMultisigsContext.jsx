import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { useChainSettings } from "next-common/context/chain";
import { usePageProps } from "next-common/context/page";
import { isPolkadotAddress } from "next-common/utils/viewfuncs/isPolkadotAddress";
import { tryConvertToEvmAddress } from "next-common/utils/mixedChainUtil";
import { fetchProfileMultisigsData } from "next-common/services/multisig";

const ProfileMultisigsContext = createContext(null);

const EMPTY_DATA = Object.freeze({
  summary: {
    badge: "",
    signatories: [],
    threshold: undefined,
  },
  activeCountAsMultisig: 0,
  activeCountAsSignatory: 0,
});

function sameInputs(previous, next) {
  if (!previous || previous.length !== next.length) {
    return false;
  }
  return previous.every((value, index) => Object.is(value, next[index]));
}

export default function ProfileMultisigsProvider({ address, children }) {
  const pathname = usePathname();
  const { id } = usePageProps();
  const { hasMultisig } = useChainSettings();
  const supported = isPolkadotAddress(address) && hasMultisig;
  const maybeEvmAddress = tryConvertToEvmAddress(id);
  const active =
    !!pathname && pathname.startsWith(`/user/${maybeEvmAddress}/multisigs`);
  const addressKey = supported && address ? address : null;
  const enabled = active && !!addressKey;

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({
    key: null,
    status: "idle",
    data: null,
    error: null,
  });
  const completedRef = useRef(null);
  const inputs = [addressKey, attempt];

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    if (sameInputs(completedRef.current, inputs)) {
      return undefined;
    }

    let cancelled = false;
    let settled = false;
    const controller = new AbortController();
    setState({ key: addressKey, status: "loading", data: null, error: null });

    fetchProfileMultisigsData(addressKey, { signal: controller.signal })
      .then((data) => {
        settled = true;
        if (cancelled) {
          return;
        }
        completedRef.current = inputs;
        setState({ key: addressKey, status: "success", data, error: null });
      })
      .catch((error) => {
        settled = true;
        if (cancelled) {
          return;
        }
        completedRef.current = inputs;
        setState({ key: addressKey, status: "error", data: null, error });
      });

    return () => {
      cancelled = true;
      if (!settled) {
        completedRef.current = null;
      }
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, addressKey, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const current = !!addressKey && state.key === addressKey;
  const loading = enabled && (!current || state.status === "loading");
  let data = null;
  if (!supported) {
    data = EMPTY_DATA;
  } else if (current) {
    data =
      state.status === "success"
        ? state.data
        : state.status === "error"
        ? EMPTY_DATA
        : null;
  }
  const error = current ? state.error : null;

  return (
    <ProfileMultisigsContext.Provider value={{ data, loading, error, retry }}>
      {children}
    </ProfileMultisigsContext.Provider>
  );
}

function useProfileMultisigsContext() {
  return useContext(ProfileMultisigsContext);
}

export function useProfileMultisigsActiveContext() {
  const { data, loading } = useProfileMultisigsContext();

  return {
    activeCount: data
      ? data.activeCountAsMultisig + data.activeCountAsSignatory
      : null,
    activeCountAsMultisig: data ? data.activeCountAsMultisig : null,
    activeCountAsSignatory: data ? data.activeCountAsSignatory : null,
    isActiveCountAsMultisigLoading: loading,
    isActiveCountAsSignatoryLoading: loading,
  };
}

export function useProfileMultisigsDataContext() {
  const { data, loading } = useProfileMultisigsContext();

  return {
    data: data?.summary ?? null,
    loading,
  };
}
