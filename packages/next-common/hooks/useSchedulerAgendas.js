import { useCallback, useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import useSchedulerQuery from "./useSchedulerQuery";

export default function useSchedulerAgendas() {
  const { api, blockHash, connectionError, retryConnection } = useContextPapi();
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

  const result = useSchedulerQuery(api ? query : null);
  if (api) return result;
  return {
    ...result,
    awaitingApi: true,
    loading: !connectionError,
    error: connectionError ?? null,
    retryConnection,
  };
}

export function useSchedulerAgendasWithScanHeight(height) {
  const result = useSchedulerAgendas();
  const { data } = result;
  // Agendas are sorted. Keep the same array until a task expires so each new
  // block doesn't restart scheduled spend decoding and preimage reads.
  const first = data.findIndex((item) => item.blockNumber > (height ?? 0));
  const filteredData = useMemo(
    () => (first < 0 ? [] : data.slice(first)),
    [data, first],
  );
  return { ...result, filteredData };
}
