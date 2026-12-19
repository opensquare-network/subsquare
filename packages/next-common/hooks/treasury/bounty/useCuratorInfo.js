import { useCuratorParams } from "next-common/context/treasury/bounties";
import useIsPureProxy from "next-common/hooks/useIsPureProxy";
import { useAsync } from "react-use";
import { useCuratorReads } from "./useCuratorMultisigAddress";

function useAccountData(read, address) {
  const { value, loading } = useAsync(
    async () => ({ read, address, data: await read(address) }),
    [read, address],
  );
  // useAsync retains the last value while the next request is pending.
  if (value && (value.read !== read || value.address !== address)) {
    return { loading: true };
  }
  return { value: value?.data, loading };
}

export default function useCuratorInfo(address) {
  const reads = useCuratorReads(useCuratorParams()?.reads);
  const { value: proxies, loading: proxiesLoading } = useAccountData(
    reads.proxies,
    address,
  );
  const { value: multisigData, loading: multisigLoading } = useAccountData(
    reads.multisig,
    address,
  );
  const { isPure, loading: isPureLoading } = useIsPureProxy(address);

  return {
    isPure,
    isProxy: proxies?.length > 0,
    proxies,
    isMultisig: multisigData?.signatories?.length > 0,
    multisigData,
    isLoading: proxiesLoading || isPureLoading || multisigLoading,
  };
}
