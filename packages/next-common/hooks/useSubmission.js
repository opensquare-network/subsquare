import { useCallback, useMemo, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "react-use";

// One confirmation owns the entire operation, including all chunks. Recreating
// an equivalent account object must not cancel an in-flight wallet request.
export default function useSubmission({
  api,
  destinationChain,
  submissionKey,
  signer,
  isWatchOnly,
  feeAssetType,
}) {
  const identity = JSON.stringify([
    signer?.address,
    signer?.realAddress,
    signer?.meta?.source,
    signer?.proxyAddress,
    signer?.selectedProxyAddress,
    signer?.selectedProxyType,
    signer?.multisig?.multisigAddress,
    signer?.multisig?.threshold?.toString(),
    signer?.multisig?.signatories,
    signer?.multisig?.when?.height?.toString(),
    signer?.multisig?.when?.index?.toString(),
    isWatchOnly,
    feeAssetType,
    destinationChain,
  ]);
  const owner = useMemo(() => ({ api, identity }), [api, identity]);
  const current = useRef(null);
  const [state, setState] = useState(null);

  useIsomorphicLayoutEffect(() => {
    const session = { owner };
    current.current = session;
    return () => {
      current.current = null;
      session.controller?.abort();
    };
  }, [owner]);

  // Editing a form cancels the old request before wallet handoff. Keep its
  // lock until it settles, including when the wallet is already open.
  const revision = JSON.stringify(submissionKey);
  useIsomorphicLayoutEffect(() => {
    const session = current.current;
    return () => session?.controller?.abort();
  }, [owner, revision]);

  const run = useCallback(
    async (task) => {
      const session = current.current;
      if (session?.owner !== owner || session.controller) return;
      const controller = new AbortController();
      session.controller = controller;
      setState({ owner, wrapping: true });
      try {
        await task(controller, () => setState({ owner, wrapping: false }));
      } finally {
        session.controller = null;
        if (current.current === session) setState(null);
      }
    },
    [owner],
  );

  return {
    run,
    isSubmitting: state?.owner === owner,
    isWrapping: state?.owner === owner && state.wrapping,
  };
}
