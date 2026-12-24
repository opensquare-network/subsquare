import { useContextApi } from "next-common/context/api";
import { democracyDelegators } from "next-common/utils/democracy/getDemocracyBeenDelegatedListByAddress";
import useSubDemocracyDelegating from "next-common/utils/hooks/referenda/useSubDemocracyDelegating";
import useDelegatorList from "./useDelegatorList";

export default function useBeenDelegated(address) {
  const api = useContextApi();
  const { delegations, isLoading } = useSubDemocracyDelegating(address);
  const list = useDelegatorList(democracyDelegators, api, address, delegations);
  return { ...list, delegations, isLoading: isLoading || list.isLoading };
}
