import { useContext } from "react";
import { RpcChainContext } from "next-common/context/api/scope";
import PapiContext from "next-common/context/papi";
import { createConnectionPool } from "next-common/services/chain/connectionPool";
import { getPapi } from "next-common/services/chain/papi";
import useSharedConnection from "./useSharedConnection";

const empty = { api: null, client: null };
const { acquire: acquirePapi } = createConnectionPool(
  async (urls) => {
    if (!urls.length) throw new Error("No RPC endpoints configured");
    // The PAPI WebSocket provider handles rotation within the target chain.
    return getPapi(urls.length === 1 ? urls[0] : urls);
  },
  ({ client }) => client.destroy(),
);

export default function useScopedPapi(selection) {
  const currentChain = useContext(RpcChainContext);
  const parent = useContext(PapiContext);
  const { target, endpoints } = selection ?? {};
  const isCurrent = target && target === currentChain;
  const shared = useSharedConnection(
    acquirePapi,
    target,
    isCurrent ? null : endpoints,
  );
  if (!selection) return parent ?? empty;
  if (!isCurrent) return shared.value ?? empty;
  // A nested page can have its own NodeSwitch but inherit the outer PAPI provider.
  return parent?.rpcChain === target ? parent : empty;
}
