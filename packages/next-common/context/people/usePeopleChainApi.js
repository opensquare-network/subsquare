import { useEffect, useMemo, useState } from "react";
import getChainSettings from "next-common/utils/consts/settings";
import { getChainApi } from "next-common/utils/getChainApi";

// This provider owns the connection it creates, including one that finishes
// connecting after the profile closes or switches to another People chain.
export default function usePeopleChainApi(chain) {
  const endpoints = useMemo(
    () => chain && getChainSettings(chain)?.endpoints?.map(({ url }) => url),
    [chain],
  );
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    if (!endpoints?.length) return;
    let closed = false;
    let active;
    getChainApi(endpoints)
      .then((api) => {
        if (closed) return api.disconnect();
        active = api;
        setConnection({ endpoints, api });
      })
      .catch(console.error);
    return () => {
      closed = true;
      active?.disconnect().catch(console.error);
    };
  }, [endpoints]);

  return connection && connection.endpoints === endpoints
    ? connection.api
    : null;
}
