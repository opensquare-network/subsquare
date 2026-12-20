import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { queryProxies } from "next-common/services/gql/proxy";
import { useCallback, useState, useEffect } from "react";

export default function useFetchProfileProxies({
  delegator,
  delegatee,
  // isActive = true,
}) {
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState({ items: [], total: 0 });

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setFailed(false);

    try {
      const result = await queryProxies({ delegator, delegatee });
      const items = (result || []).map((item) => {
        item["type"] = item?.proxyType;
        return item;
      });

      setData({
        items,
        total: items?.length || 0,
      });
    } catch (e) {
      console.error(e);
      setFailed(true);
      setData({ items: [], total: 0 });
    } finally {
      setIsLoading(false);
    }
  }, [delegator, delegatee]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    isLoading,
    failed,
    data,
  };
}

export function useFetchMyProfileProxies() {
  const profileAddress = useProfileAddress();
  const { data, isLoading, failed } = useFetchProfileProxies({
    delegator: profileAddress,
  });

  return {
    isLoading,
    failed,
    data,
  };
}

export function useFetchReceivedProfileProxies() {
  const profileAddress = useProfileAddress();
  const { data, isLoading, failed } = useFetchProfileProxies({
    delegatee: profileAddress,
  });

  return {
    isLoading,
    failed,
    data,
  };
}
