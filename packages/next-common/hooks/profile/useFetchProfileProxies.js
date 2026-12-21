import { useMemo } from "react";
import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { queryProxies } from "next-common/services/gql/proxy";
import useRelationshipQuery from "../useRelationshipQuery";

const EMPTY_DATA = { items: [], total: 0 };

async function readProfileProxies(filters) {
  const proxies = await queryProxies(filters);
  const items = proxies.map((proxy) => ({ ...proxy, type: proxy.proxyType }));
  return { items, total: items.length };
}

export default function useFetchProfileProxies({ delegator, delegatee }) {
  const filters = useMemo(
    () => ({ delegator, delegatee }),
    [delegator, delegatee],
  );
  const { value, loading, failed } = useRelationshipQuery(
    readProfileProxies,
    filters,
    Boolean(delegator || delegatee),
  );
  return { data: value ?? EMPTY_DATA, isLoading: loading, failed };
}

export function useFetchMyProfileProxies() {
  const delegator = useProfileAddress();
  return useFetchProfileProxies({ delegator });
}

export function useFetchReceivedProfileProxies() {
  const delegatee = useProfileAddress();
  return useFetchProfileProxies({ delegatee });
}
