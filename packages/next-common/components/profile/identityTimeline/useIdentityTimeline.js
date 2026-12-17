import { useCallback, useEffect, useState } from "react";

export function sortIdentityTimeline(data) {
  if (!Array.isArray(data) || data.length === 0) {
    return [];
  }

  return [...data].sort((a, b) => {
    const aTime = a?.indexer?.blockTime ?? 0;
    const bTime = b?.indexer?.blockTime ?? 0;
    return aTime - bTime;
  });
}

function buildQuery(address) {
  return {
    operationName: "GetIdentityTimeline",
    variables: {
      account: address,
    },
    query: `query GetIdentityTimeline($account: String!) {
      identityTimeline(account: $account) {
        name
        args
          indexer {
            chain
            blockHeight
            blockHash
            blockTime
            extrinsicIndex
            eventIndex
            __typename
          }
        __typename
      }
    }`,
  };
}

export default function useIdentityTimeline(address, identityApiUrl) {
  const [attempt, setAttempt] = useState(0);
  const key = address && identityApiUrl ? `${identityApiUrl}|${address}` : null;
  const [state, setState] = useState({
    key: null,
    status: "loading",
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!key) {
      setState({ key: null, status: "success", data: [], error: null });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ key, status: "loading", data: null, error: null });

    fetch(identityApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify(buildQuery(address)),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(response.statusText);
        }
        return response.json();
      })
      .then((result) => {
        if (cancelled) {
          return;
        }
        setState({
          key,
          status: "success",
          data: sortIdentityTimeline(result.data?.identityTimeline),
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }
        setState({ key, status: "error", data: [], error });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [key, identityApiUrl, address, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const current = state.key === key;
  const loading = key ? !current || state.status === "loading" : false;
  const timeline = !key
    ? []
    : current && state.status !== "loading"
    ? state.data ?? []
    : null;
  const error = current ? state.error : null;

  return { timeline, loading, error, retry };
}
