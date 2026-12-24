import { useMemo } from "react";
import { isNil } from "lodash-es";
import { useContextApi } from "next-common/context/api";
import { useContextPapiApi } from "next-common/context/papi";
import useCoretimeStatus from "next-common/context/coretime/status";
import useBrokerList from "../hooks/useBrokerList";
import { formatRegionEntry } from "./utils";

export default function useRegions() {
  const api = useContextPapiApi();
  const contextApi = useContextApi();
  const status = useCoretimeStatus();
  const lastTimeslice = status?.lastTimeslice;
  const timeslicePeriod =
    contextApi?.consts.broker?.timeslicePeriod?.toNumber();
  const snapshot = useBrokerList(api, 0, "Regions", { at: "best" });
  const entries = snapshot?.items;

  const regions = useMemo(() => {
    if (!entries || isNil(lastTimeslice) || isNil(timeslicePeriod)) {
      return [];
    }
    return entries
      .map((entry) => formatRegionEntry(entry, lastTimeslice, timeslicePeriod))
      .sort((a, b) => b.begin - a.begin || a.core - b.core);
  }, [entries, lastTimeslice, timeslicePeriod]);

  return {
    regions,
    loading: !snapshot || isNil(lastTimeslice) || isNil(timeslicePeriod),
  };
}
