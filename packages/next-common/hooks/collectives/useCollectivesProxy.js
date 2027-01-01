import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import { immediateProxyTypes } from "next-common/utils/sendTransaction/collectivesProxy";

export default function useCollectivesProxy(signer) {
  const chain = useChain();
  const { address, selectedProxyAddress, selectedProxyType, proxyAddress } =
    signer || {};
  const delegator = selectedProxyAddress || proxyAddress;
  const delegate = selectedProxyAddress ? proxyAddress || address : address;
  const skip = chain !== Chains.collectives || !delegator || !!signer?.multisig;

  const { result, loading } = useSubStorage("proxy", "proxies", [delegator], {
    skip,
  });
  if (skip) return {};

  return {
    loading,
    types: immediateProxyTypes(result?.[0] ?? [], delegate, selectedProxyType),
  };
}
