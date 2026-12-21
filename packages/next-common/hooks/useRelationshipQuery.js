import { useAsync } from "react-use";

export default function useRelationshipQuery(read, address, enabled = true) {
  const { value, loading, error } = useAsync(async () => {
    if (enabled) {
      return read(address);
    }
  }, [read, address, enabled]);

  return {
    value: error ? null : value,
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
