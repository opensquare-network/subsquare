import { useOnchainData } from "next-common/context/post";
import { useDispatch } from "react-redux";
import { useEffect, useMemo, useState } from "react";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { triggerFetchVotes } from "next-common/store/reducers/referenda/votes";
import { useContextApi } from "next-common/context/api";
import { useReferendaPallet } from "next-common/context/referenda/pallet";

export default function useSubReferendumInfo() {
  const pallet = useReferendaPallet();
  const { referendumIndex, info: indexedInfo } = useOnchainData();

  const dispatch = useDispatch();
  const votingFinishHeight = useReferendumVotingFinishHeight();
  const api = useContextApi();

  // A new visit must not render a previous subscription, even for A -> B -> A.
  const source = useMemo(
    () => ({ api, pallet, referendumIndex, votingFinishHeight, indexedInfo }),
    [api, pallet, referendumIndex, votingFinishHeight, indexedInfo],
  );
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    const { api, pallet, referendumIndex, votingFinishHeight, indexedInfo } =
      source;
    const subscribe = api?.query?.[pallet]?.referendumInfoFor;
    if (!subscribe || votingFinishHeight != null || referendumIndex == null) {
      setSnapshot({ source, info: indexedInfo });
      return;
    }

    let cancelled = false;
    let unsub;
    async function start() {
      try {
        const stop = await subscribe(referendumIndex, (optionalInfo) => {
          if (cancelled || !optionalInfo?.isSome) {
            return;
          }

          const info = optionalInfo.unwrap();
          if (!info.isOngoing) {
            return;
          }

          setSnapshot({ source, info: info.asOngoing.toJSON() });
          if (pallet === "referenda") {
            dispatch(triggerFetchVotes());
          }
        });
        if (cancelled) stop?.();
        else unsub = stop;
      } catch (error) {
        if (!cancelled) {
          setSnapshot({ source, info: indexedInfo });
          console.error(error);
        }
      }
    }
    start();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [source, dispatch]);

  return snapshot?.source === source ? snapshot.info : null;
}
