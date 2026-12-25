import { useCallback } from "react";
import { useDispatch } from "react-redux";
import {
  Referenda,
  useModuleTab,
} from "next-common/components/profile/votingHistory/common";
import { setDemocracyDelegatesTriggerUpdate } from "next-common/store/reducers/democracy/delegates";
import { useReferendaDelegatesRefresh } from "../referenda/refreshContext";

export default function useRefreshDelegates() {
  const tab = useModuleTab();
  const dispatch = useDispatch();
  const referenda = useReferendaDelegatesRefresh();
  const refreshDemocracy = useCallback(() => {
    dispatch(setDemocracyDelegatesTriggerUpdate());
  }, [dispatch]);

  return tab === Referenda ? referenda.refresh : refreshDemocracy;
}
