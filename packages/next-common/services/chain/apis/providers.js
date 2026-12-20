const connections = new Map();

export default async function getApiProvider(endpoint, signal) {
  const { WsProvider } = await import("@polkadot/api");
  signal?.throwIfAborted();
  // Look up the socket after the import so concurrent consumers share it.
  if (!connections.has(endpoint)) {
    connections.set(endpoint, {
      provider: new WsProvider(endpoint, 1000),
      consumers: new Set(),
    });
  }
  const { provider, consumers } = connections.get(endpoint);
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
}
