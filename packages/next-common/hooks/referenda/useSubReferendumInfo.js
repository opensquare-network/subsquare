import { useOnchainData } from "next-common/context/post";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import {
  clearReferendaReferendumInfo,
  setReferendaReferendumInfo,
} from "../../store/reducers/referenda/info";
import { triggerFetchVotes } from "next-common/store/reducers/referenda/votes";
import { useContextApi } from "next-common/context/api";
import { useReferendaPallet } from "next-common/context/referenda/pallet";

export default function useSubReferendumInfo() {
  const pallet = useReferendaPallet();
  const onchain = useOnchainData();
  const { referendumIndex } = onchain;

  const dispatch = useDispatch();
  const votingFinishHeight = useReferendumVotingFinishHeight();
  const api = useContextApi();

  useEffect(() => {
    const subscribe = api?.query?.[pallet]?.referendumInfoFor;
    if (!subscribe || votingFinishHeight != null || referendumIndex == null) {
      dispatch(setReferendaReferendumInfo(onchain.info));
      return () => dispatch(clearReferendaReferendumInfo());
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

          dispatch(setReferendaReferendumInfo(info.asOngoing.toJSON()));
          if (pallet === "referenda") {
            dispatch(triggerFetchVotes());
          }
        });
        if (cancelled) stop?.();
        else unsub = stop;
      } catch (error) {
        if (!cancelled) {
          dispatch(setReferendaReferendumInfo(onchain.info));
          console.error(error);
        }
      }
    }
    start();

    return () => {
      cancelled = true;
      unsub?.();
      dispatch(clearReferendaReferendumInfo());
    };
  }, [
    api,
    votingFinishHeight,
    referendumIndex,
    pallet,
    dispatch,
    onchain.info,
  ]);
}
