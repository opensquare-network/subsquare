import {
  PromptTypes,
  ScrollPromptItemWrapper,
} from "next-common/components/scrollPrompt";
import { CACHE_KEY } from "next-common/utils/constants";
import { useCookieValue } from "next-common/utils/hooks/useCookieValue";
import Link from "next-common/components/link";
import { createContext, useCallback, useContext, useMemo } from "react";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { hasExplorerMultisig } from "next-common/services/multisig";
import useMultisigAccount from "next-common/hooks/multisig/useMultisigAccount";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useRouter } from "next/router";

export default function useMultisigPrompt() {
  const [visible, setVisible] = useCookieValue(
    CACHE_KEY.multisigPromptVisible,
    true,
  );
  const router = useRouter();
  const chain = useChain();
  const settings = useChainSettings();
  const realAddress = useRealAddress();
  const enabled =
    visible &&
    router.pathname === "/" &&
    settings?.multisigApiPrefix &&
    realAddress?.trim();
  const { total, isLoading, failed } = useMultisigAccount(
    enabled ? realAddress : null,
  );
  const load = useCallback(
    (signal) => hasExplorerMultisig(chain, realAddress, signal),
    [chain, realAddress],
  );
  const hasHistory = useAsyncQuery(
    enabled && !isLoading && !failed && !total ? load : null,
  )?.value;

  return useMemo(() => {
    if (!hasHistory) return null;

    return {
      key: CACHE_KEY.multisigPromptVisible,
      message: (
        <div>
          Manage your multisig accounts{" "}
          <Link className="underline" href="/account/multisigs?tab=accounts">
            here
          </Link>
          . You will be able to create multisigs on subsquare.
        </div>
      ),
      type: PromptTypes.INFO,
      close: () => setVisible(false, { expires: 15 }),
    };
  }, [hasHistory, setVisible]);
}

// The scrolling panel renders each prompt three times. Load once per panel.
const PromptContext = createContext(null);

export function MultisigPromptProvider({ children }) {
  const prompt = useMultisigPrompt();
  return (
    <PromptContext.Provider value={prompt}>{children}</PromptContext.Provider>
  );
}

export function MultisigPrompt({ onClose }) {
  const prompt = useContext(PromptContext);
  if (!prompt) {
    return null;
  }
  return (
    <ScrollPromptItemWrapper
      prompt={{
        ...prompt,
        close: () => {
          onClose?.();
          prompt?.close();
        },
      }}
    />
  );
}
