import { useCallback } from "react";
import { useSelector } from "react-redux";
import {
  Democracy,
  Referenda,
  useModuleTab,
} from "next-common/components/profile/votingHistory/common";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { backendApi } from "next-common/services/nextApi";
import {
  delegationDemocracyDelegatesAddressApi,
  delegationReferendaDelegatesAddressApi,
} from "next-common/services/url";
import { democracyDelegatesTriggerUpdateSelector } from "next-common/store/reducers/democracy/delegates";
import { useReferendaDelegatesRefresh } from "../../referenda/refreshContext";

const paths = {
  [Referenda]: delegationReferendaDelegatesAddressApi,
  [Democracy]: delegationDemocracyDelegatesAddressApi,
};

export default function useAddressDelegation(address) {
  const tab = useModuleTab();
  const { revision } = useReferendaDelegatesRefresh();
  const democracyTrigger = useSelector(democracyDelegatesTriggerUpdateSelector);
  const trigger = tab === Referenda ? revision : democracyTrigger;
  const path = address ? paths[tab](address) : null;
  const load = useCallback(
    async (signal) => {
      const { result, error } = await backendApi.fetch(path, {}, { signal });
      if (error) throw error;
      return result ?? null;
    },
    // Reload this address after a successful announcement change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path, trigger],
  );
  const query = useAsyncQuery(path ? load : null);
  return {
    value: query?.value ?? null,
    loading: !!path && !query,
    failed: query?.failed ?? false,
    error: query?.error ?? null,
  };
}
