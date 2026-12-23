export default function BrokerReadError({ subject, retry }) {
  return (
    <div role="alert" className="py-2 text14Medium text-textSecondary">
      Failed to load {subject}.
      <button type="button" className="ml-2 text-textLink" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
