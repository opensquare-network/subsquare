import React from "react";

export default function DelegationsError({ retry }) {
  return (
    <div role="alert" className="text14Medium text-textSecondary">
      Failed to load your delegations.
      <button type="button" className="ml-2 text-textLink" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
