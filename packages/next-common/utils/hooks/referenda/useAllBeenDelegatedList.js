import BigNumber from "bignumber.js";
import { groupBy, sumBy } from "lodash-es";
import { calcVotes } from "next-common/utils/democracy/votes/passed/common";
import { Conviction } from "next-common/utils/referendumCommon";
import { useCallback, useMemo } from "react";
import { usePageProps } from "../../../context/page";
import { gov2Delegators } from "../../gov2/gov2ReferendumVote";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import useDelegatorList from "next-common/hooks/useDelegatorList";
import useRealAddress from "../useRealAddress";
import { useContextApi } from "next-common/context/api";
import { backendApi } from "next-common/services/nextApi";

export function useServerAllBeenDelegatedList(address) {
  const { tracks = [] } = usePageProps();
  const load = useCallback(async () => {
    const { result } = await backendApi.fetch(
      `users/${address}/referenda/delegators`,
    );
    return result || [];
  }, [address]);
  const response = useAsyncQuery(address ? load : null);
  const value = response?.value;

  const trackGroupedData = useMemo(() => {
    const trackGroups = {};
    for (const item of value || []) {
      trackGroups[item.trackId] = trackGroups[item.trackId] || [];
      trackGroups[item.trackId].push(item);
    }
    return Object.entries(trackGroups).map(([trackId, beenDelegated]) => {
      const track = tracks.find((t) => t.id === parseInt(trackId));
      return {
        track,
        beenDelegated: beenDelegated.map((i) => ({
          conviction: i.conviction,
          balance: i.balance,
          trackId: i.trackId,
          delegator: i.account,
          target: i.delegatee,
          votes: i.votes,
        })),
        totalVotes: beenDelegated
          .reduce((acc, i) => acc.plus(i.votes), new BigNumber(0))
          .toString(),
        totalBalance: beenDelegated
          .reduce((acc, i) => acc.plus(i.balance), new BigNumber(0))
          .toString(),
      };
    });
  }, [value, tracks]);

  return {
    value: trackGroupedData,
    loading: !!address && !response,
  };
}

export function useMaybeServerAllBeenDelegatedList(address) {
  const { value: serverData, loading: isServerDataLoading } =
    useServerAllBeenDelegatedList(address);

  const {
    beenDelegatedList,
    isLoading: isOnchainDataLoading,
    hasSnapshot,
    error,
    refresh,
  } = useAllBeenDelegatedList(address);

  // Only fall back to the server if there is no usable chain snapshot.
  if (!isOnchainDataLoading && (!error || hasSnapshot)) {
    return {
      beenDelegatedList,
      isLoading: false,
      refresh,
    };
  }

  return {
    beenDelegatedList: serverData,
    isLoading: isServerDataLoading,
    refresh,
  };
}

/**
 * @description returns all been delegated
 */
export function useAllBeenDelegatedList(address) {
  const api = useContextApi();
  const { tracks = [] } = usePageProps();
  const { beenDelegatedList, isLoading, refresh, error, hasSnapshot } =
    useDelegatorList(gov2Delegators, api, address);
  const loading = isLoading || (!!address && !api);
  const grouped = useMemo(() => {
    const list = beenDelegatedList.map((item) => {
      const conviction = Conviction[item.conviction];
      const votes = calcVotes(item.balance, conviction);

      return {
        ...item,
        conviction,
        votes,
      };
    });
    const trackGroups = groupBy(list, "trackId");
    return Object.keys(trackGroups)
      .map((k) => {
        const trackId = parseInt(k);
        const track = tracks.find((t) => t.id === trackId);
        const beenDelegated = trackGroups[trackId];
        /**
         * @description track total votes
         */
        const totalVotes = sumBy(beenDelegated, (i) =>
          BigNumber(i.votes).toNumber(),
        );
        /**
         * @description track total balance
         */
        const totalBalance = sumBy(beenDelegated, (i) =>
          BigNumber(i.balance).toNumber(),
        );
        if (!track) {
          return null;
        }
        return { track, beenDelegated, totalVotes, totalBalance };
      })
      .filter((v) => v);
  }, [beenDelegatedList, tracks]);

  return {
    beenDelegatedList: loading ? null : grouped,
    hasSnapshot,
    isLoading: loading,
    refresh,
    error,
  };
}

/**
 * @description returns all my been delegated
 */
export function useAllMyBeenDelegatedList() {
  const realAddress = useRealAddress();
  return useAllBeenDelegatedList(realAddress);
}

export function useMaybeServerAllMyBeenDelegatedList() {
  const realAddress = useRealAddress();
  return useMaybeServerAllBeenDelegatedList(realAddress);
}
