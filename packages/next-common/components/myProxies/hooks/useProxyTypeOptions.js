import { useMemo } from "react";
import { useContextApi } from "next-common/context/api";

export function useProxyTypeOptions() {
  const api = useContextApi();
  return useMemo(() => {
    if (!api) return { options: [], isLoading: true };

    try {
      const meta = api.tx.proxy.addProxy.meta.args[1];
      const typeDef = api.registry.createType(meta.type.toString());
      const options = typeDef.defKeys.filter(
        (type) => !type.startsWith("__Unused"),
      );

      return { options, isLoading: false };
    } catch {
      return { options: [], isLoading: false };
    }
  }, [api]);
}
