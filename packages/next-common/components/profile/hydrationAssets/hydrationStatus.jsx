import Loading from "next-common/components/loading";

export default function HydrationStatus({ error, retry }) {
  if (!error) {
    return (
      <div
        className="flex justify-center py-6"
        role="status"
        aria-label="Connecting to Hydration"
      >
        <Loading size={20} />
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="text14Medium text-textTertiary py-6 text-center"
    >
      {error}{" "}
      <button type="button" className="text-theme500 underline" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
