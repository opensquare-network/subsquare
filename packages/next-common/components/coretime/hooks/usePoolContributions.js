import { useMemo, useReducer } from "react";
import useBrokerList from "./useBrokerList";

function formatContributionEntry({ args, value }) {
  const [regionId] = args ?? [];
  return {
    begin: Number(regionId?.begin),
    core: Number(regionId?.core),
    mask: regionId?.mask,
    length: Number(value?.length ?? 0),
    payee: value?.payee,
  };
}

export default function usePoolContributions(api) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const snapshot = useBrokerList(api, attempt, "InstaPoolContribution");
  const contributions = useMemo(
    () => snapshot?.items?.map(formatContributionEntry) ?? null,
    [snapshot],
  );

  return {
    contributions,
    loading: !snapshot,
    failed: snapshot?.failed ?? false,
    retry,
  };
}
