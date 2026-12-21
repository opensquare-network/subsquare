import useAsyncQuery from "../useAsyncQuery";

export default function useTransferHistoryQuery(load) {
  const result = useAsyncQuery(load);
  const page = result?.value;

  return {
    value: page?.value ?? [],
    total: page?.total ?? 0,
    loading: !result,
    error: result?.error ?? null,
  };
}
