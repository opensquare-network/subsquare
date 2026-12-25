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
import {
  democracyDelegatesTriggerUpdateSelector,
  setDemocracyMyDelegate,
} from "next-common/store/reducers/democracy/delegates";
import {
  referendaDelegatesTriggerUpdateSelector,
  setReferendaMyDelegate,
} from "next-common/store/reducers/referenda/delegates";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

const modules = {
  [Referenda]: {
    getPath: delegationReferendaDelegatesAddressApi,
    selectTrigger: referendaDelegatesTriggerUpdateSelector,
    setMyDelegate: setReferendaMyDelegate,
  },
  [Democracy]: {
    getPath: delegationDemocracyDelegatesAddressApi,
    selectTrigger: democracyDelegatesTriggerUpdateSelector,
    setMyDelegate: setDemocracyMyDelegate,
  },
};

function useDelegationQuery(address, moduleTab) {
  const config = modules[moduleTab];
  if (!config) {
    throw new Error("Invalid module tab");
  }

  const trigger = useSelector(config.selectTrigger);
  const path = address ? config.getPath(address) : null;
  const load = useCallback(
    async (signal) => {
      const { result, error } = await backendApi.fetch(path, {}, { signal });
      if (error) throw error;
      return result || null;
    },
    // Publishing or revoking starts a new request for the same path.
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

export default function useAddressDelegation(address) {
  const moduleTab = useModuleTab();
  return useDelegationQuery(address, moduleTab);
}

function useMyDelegation(moduleTab) {
  const dispatch = useDispatch();
  const realAddress = useRealAddress();
  const { value } = useDelegationQuery(realAddress, moduleTab);
  const { setMyDelegate } = modules[moduleTab];

  // Keep Redux in sync without rendering a previous account's delegate.
  useEffect(() => {
    dispatch(setMyDelegate(value));
  }, [dispatch, setMyDelegate, value]);

  return value;
}

export function useMyReferendaDelegation() {
  return useMyDelegation(Referenda);
}

export function useMyDemocracyDelegation() {
  return useMyDelegation(Democracy);
}
