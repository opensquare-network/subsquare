import { useEffect, useState } from "react";
import { isAddress } from "@polkadot/util-crypto";
import { fetchAllMultisigs } from "next-common/services/multisig";

export default function useQueryAllMultisigData({
  search = "",
  queryType = "multisig",
  offset = 0,
  limit = 10,
}) {
  const invalidSearch = search !== "" && !isAddress(search);
  const key = `${search}|${queryType}|${offset}|${limit}`;
  const [state, setState] = useState({
    key: null,
    status: "loading",
    data: null,
  });

  useEffect(() => {
    if (invalidSearch) {
      setState({
        key,
        status: "success",
        data: { multisigs: [], total: 0 },
      });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ key, status: "loading", data: null });

    fetchAllMultisigs({
      search,
      queryType,
      offset,
      limit,
      signal: controller.signal,
    })
      .then((data) => {
        if (cancelled) {
          return;
        }
        setState({ key, status: "success", data });
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setState({ key, status: "error", data: null });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [invalidSearch, key, search, queryType, offset, limit]);

  const current = state.key === key;
  return {
    data: current ? state.data : null,
    isLoading: current ? state.status === "loading" : true,
  };
}
