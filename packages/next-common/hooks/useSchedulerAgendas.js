import { useCallback, useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import useSchedulerQuery from "./useSchedulerQuery";

export default function useSchedulerAgendas() {
  const { api, blockHash } = useContextPapi();
  const query = useCallback(
    async (signal) => {
      const agenda = api.query.Scheduler.Agenda;
      // BlockPapi supplies its own final options argument with the block hash.
      const entries = blockHash
        ? await agenda.getEntries()
        : await agenda.getEntries({ signal });
      if (signal.aborted) return [];

      return entries
        .flatMap(({ keyArgs, value: values }) =>
          values.map((value) => ({
            ...value,
            maybeId: value?.maybeId ?? null,
            originRole: value?.origin?.value?.type ?? null,
            blockNumber: keyArgs[0],
          })),
        )
        .sort((a, b) => a.blockNumber - b.blockNumber);
    },
    [api, blockHash],
  );

  return useSchedulerQuery(api ? query : null);
}

export function useSchedulerAgendasWithScanHeight(scanHeight) {
  const result = useSchedulerAgendas();
  const { data } = result;
  const filteredData = useMemo(
    () => data.filter((item) => item.blockNumber > (scanHeight ?? 0)),
    [data, scanHeight],
  );
  return { ...result, filteredData };
}
