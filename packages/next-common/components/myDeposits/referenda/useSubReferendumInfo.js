import { useEffect, useMemo, useState } from "react";
import { useContextApi } from "next-common/context/api";

export default function useSubReferendumInfo(pallet, referendumIndex) {
  const api = useContextApi();
  // Returning to the same referendum must wait for a fresh notification.
  const source = useMemo(
    () => ({ api, pallet, referendumIndex }),
    [api, pallet, referendumIndex],
  );
  const [snapshot, setSnapshot] = useState();

  useEffect(() => {
    const { api, pallet, referendumIndex } = source;
    const storage = api?.query?.[pallet];
    if (
      referendumIndex == null ||
      typeof storage?.referendumInfoFor !== "function"
    ) {
      return;
    }

    let active = true;
    let stop;
    function onInfo(option) {
      if (!active) {
        return;
      }

      try {
        const info = option?.isSome ? option.unwrap().toJSON() : undefined;
        setSnapshot({ source, info });
      } catch {
        setSnapshot(undefined);
      }
    }

    async function subscribe() {
      try {
        stop = await storage.referendumInfoFor(referendumIndex, onInfo);
      } catch {
        if (active) {
          active = false;
          setSnapshot(undefined);
        }
        return;
      }
      if (!active) {
        stop?.();
      }
    }

    subscribe();
    return () => {
      active = false;
      stop?.();
    };
  }, [source]);

  return snapshot?.source === source ? snapshot.info : undefined;
}
