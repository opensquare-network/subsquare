import { useMemo } from "react";
import getChainSettings from "next-common/utils/consts/settings";
import useSharedChainApi from "./useSharedChainApi";

export default function useSystemChainApi(chain) {
  const endpoints = useMemo(
    () => (chain ? getChainSettings(chain)?.endpoints : null),
    [chain],
  );
  const { api } = useSharedChainApi(endpoints);
  return api ?? null;
}
