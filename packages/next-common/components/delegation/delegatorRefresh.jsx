import { useEffect } from "react";
import { useAsyncFn } from "react-use";

export default function DelegatorRefresh({ refresh }) {
  const [{ loading, error }, onClick] = useAsyncFn(async () => {
    await refresh();
  }, [refresh]);

  // Detail popups can reopen while their parent list stays mounted.
  useEffect(() => {
    refresh?.({ ifStale: true });
  }, [refresh]);

  if (!refresh) return null;
  return (
    <button
      type="button"
      className="ml-auto text14Medium text-theme500 disabled:opacity-50"
      disabled={loading}
      onClick={onClick}
    >
      {loading ? "Refreshing…" : error ? "Retry refresh" : "Refresh"}
    </button>
  );
}
