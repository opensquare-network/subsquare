import { useContextPapiApi } from "next-common/context/papi";
import { democracyPapiDelegators } from "next-common/utils/democracy/getDemocracyBeenDelegatedListByAddressWithPapi";
import useSubDemocracyDelegatingWithPapi from "next-common/utils/hooks/referenda/useSubDemocracyDelegatingWithPapi";
import useDelegatorList from "./useDelegatorList";

export default function useBeenDelegatedWithPapi(address) {
  const papi = useContextPapiApi();
  const { delegations, isLoading } = useSubDemocracyDelegatingWithPapi(address);
  const list = useDelegatorList(
    democracyPapiDelegators,
    papi,
    address,
    delegations,
  );
  return { ...list, delegations, isLoading: isLoading || list.isLoading };
}
