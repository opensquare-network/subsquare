import { useMemo, useReducer } from "react";
import { useContextPapiApi } from "next-common/context/papi";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import useBrokerList from "../../hooks/useBrokerList";
import { buildAutoRenewalIndex, buildRenewalIndex } from "./renewalInfoUtils";

export default function useCoretimeRenewalInfo() {
  const api = useContextPapiApi();
  const renewalWhen = useCoretimeSale()?.info?.regionBegin;
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const auto = useBrokerList(api, attempt, "AutoRenewals", {
    field: "value",
    at: "best",
  });
  const potential = useBrokerList(api, attempt, "PotentialRenewals", {
    at: "best",
  });
  const failed = Boolean(auto?.failed || potential?.failed);

  const autoRenewByCore = useMemo(
    () => buildAutoRenewalIndex(auto?.items),
    [auto],
  );
  const renewalByCore = useMemo(
    () => buildRenewalIndex(potential?.items, renewalWhen),
    [potential, renewalWhen],
  );

  return {
    autoRenewByCore,
    renewalByCore,
    loading: !failed && (!auto || !potential || renewalWhen == null),
    failed,
    retry,
  };
}
