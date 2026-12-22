export function createProviderPool(loadApi) {
  const connections = new Map();

  return async function getApiProvider(endpoint, signal) {
    const { WsProvider } = await loadApi();
    signal?.throwIfAborted();
    // Look up the socket after the import so concurrent consumers share it.
    if (!connections.has(endpoint)) {
      connections.set(endpoint, {
        provider: new WsProvider(endpoint, 1000),
        consumers: new Set(),
      });
    }
    const { provider, consumers } = connections.get(endpoint);
    // One abort releases every acquisition made with this signal.
    if (consumers.has(signal)) return provider;
    // A caller without an abort signal owns its provider for the application lifetime.
    consumers.add(signal);
    signal?.addEventListener(
      "abort",
      () => {
        consumers.delete(signal);
        if (consumers.size) return;
        connections.delete(endpoint);
        provider
          .disconnect()
          .catch((error) => console.warn("RPC disconnect failed", error));
      },
      { once: true },
    );
    return provider;
  };
}
