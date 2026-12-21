import { useMemo } from "react";
import { isSameAddress } from "next-common/utils/isSameAddress";
import useMergedProxies from "./useMergedProxies";

export default function useReceivedProxies(address) {
  const { proxies, loading, failed } = useMergedProxies();
  const received = useMemo(
    () => proxies.filter((item) => isSameAddress(item?.delegatee, address)),
    [proxies, address],
  );
  return { proxies: received, loading, failed };
}
