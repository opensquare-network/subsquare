import { useEffect, useMemo, useState } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";

const emptyNames = {};

export default function useNftNames(ids, requestNames, collectionId) {
  const api = useAssetHubPapi();
  const [result, setResult] = useState(null);
  // Equal ID arrays keep the same visit, but returning to a page after leaving
  // it creates a fresh visit even when the intervening page never resolved.
  const idsKey = JSON.stringify(ids ?? []);
  const visit = useMemo(
    () => ({ api, ids: JSON.parse(idsKey), requestNames, collectionId }),
    [api, idsKey, requestNames, collectionId],
  );

  useEffect(() => {
    const { api, ids, requestNames, collectionId } = visit;
    if (!api || !ids.length) {
      return;
    }

    let cancelled = false;
    const requests = requestNames(api, ids, collectionId);
    for (const [id, request] of requests) {
      request.then((name) => {
        if (!cancelled) {
          setResult((previous) => {
            const names =
              previous?.visit === visit ? previous.names : emptyNames;
            return { visit, names: { ...names, [id]: name } };
          });
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [visit]);

  return result?.visit === visit ? result.names : emptyNames;
}
