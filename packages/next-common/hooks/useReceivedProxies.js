import { useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import { isEthereumAddress } from "@polkadot/util-crypto";
import { useChain } from "next-common/context/chain";
import { encodeAddressToChain } from "next-common/services/address";
import {
  fetchAllProxies,
  fetchReceivedProxies,
} from "next-common/services/relationships/proxies";
import { latestHeightSelector } from "next-common/store/reducers/chainSlice";
import Chains from "next-common/utils/consts/chains";
import { isSameAddress } from "next-common/utils/isSameAddress";
import { useScanHeight } from "./scanHeight";
import useAllOnChainProxies from "./useAllOnChainProxies";
import useAsyncQuery from "./useAsyncQuery";
import { selectProxySource } from "./useMergedProxies";

const empty = [];
// Leave room for finality and the scan height stream's polling interval.
const maxScanLag = 12;

function useScanBehind() {
  const height = useScanHeight();
  return useSelector(
    (state) =>
      height != null && latestHeightSelector(state) - height > maxScanLag,
  );
}

export default function useReceivedProxies(address) {
  const chain = useChain();
  const behind = useScanBehind();

  // The backend matches exact strings. Only use verified SS58 indexes.
  const indexed =
    [Chains.polkadot, Chains.kusama].includes(chain) &&
    !isEthereumAddress(address);
  const delegatee = useMemo(
    () => (indexed ? encodeAddressToChain(address, chain) : address),
    [indexed, address, chain],
  );

  const load = useCallback(
    (signal) =>
      indexed ? fetchReceivedProxies(delegatee, signal) : fetchAllProxies(),
    [indexed, delegatee],
  );

  // Drop the previous snapshot during a scan outage and refetch on recovery.
  const readServer = !!delegatee && !(indexed && behind);
  const server = useAsyncQuery(readServer ? load : null);
  const rpc = useAllOnChainProxies(
    !!delegatee && (!indexed || behind || !!server?.failed),
  );

  const { proxies, loading, failed } = selectProxySource(
    {
      proxies: server?.value ?? empty,
      loading: readServer && !server,
      failed: !readServer || server?.failed,
    },
    rpc,
  );

  const received = useMemo(
    () => proxies.filter((item) => isSameAddress(item?.delegatee, delegatee)),
    [proxies, delegatee],
  );

  return { proxies: received, loading, failed: !!delegatee && failed };
}
