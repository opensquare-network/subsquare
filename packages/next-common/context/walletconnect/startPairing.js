const QR_TIMEOUT = 20_000;

// The provider emits display_uri before connect resolves. Only the QR wait
// has a short deadline. The user still needs time to approve on their phone.
export default function startPairing({
  request,
  restoring,
  chainId,
  onUri,
  onSession,
  onError,
  discardProvider,
}) {
  let active = true;
  let provider;
  let topic;

  const timer = setTimeout(() => {
    fail(
      chainId
        ? "WalletConnect timed out. Check your network and try again."
        : "Waiting for a chain connection. Please try again.",
    );
  }, QR_TIMEOUT);

  function displayUri(uri) {
    if (!active) return;
    clearTimeout(timer);
    topic = uri.match(/^wc:([^@]+)@/)?.[1];
    onUri(uri);
  }

  function stop() {
    active = false;
    clearTimeout(timer);
    provider?.removeListener("display_uri", displayUri);
  }

  function fail(message) {
    if (!active) return;

    stop();
    discardProvider();
    onError(message);
  }

  request
    .then(async (ready) => {
      if (!active || restoring || !chainId) return;

      provider = ready;
      provider.once("display_uri", displayUri);
      const approved = await provider.connect({
        namespaces: {
          polkadot: {
            chains: [chainId],
            methods: ["polkadot_signTransaction", "polkadot_signMessage"],
            events: ["chainChanged", "accountsChanged"],
          },
        },
      });

      if (!active) return;
      if (!approved)
        return fail("WalletConnect did not approve the connection.");

      stop();
      onSession(approved);
    })
    .catch(() => fail("Could not connect to WalletConnect. Please try again."));

  return () => {
    if (!active) return;
    stop();

    // A delayed display_uri from a cancelled attempt must not reach a new one.
    if (provider && !topic) discardProvider();
    if (topic) {
      provider.client.core.pairing.disconnect({ topic }).catch(() => {});
    }
  };
}
