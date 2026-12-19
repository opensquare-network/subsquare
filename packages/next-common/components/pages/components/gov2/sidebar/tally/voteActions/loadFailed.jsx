export default function VoteActionsLoadFailed({ onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 py-8 text14Medium text-textTertiary"
    >
      Failed to load vote actions.
      <button type="button" className="text-textLink" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}
