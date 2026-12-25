import React from "react";

export default function LoadError({ retry, children }) {
  return (
    <div role="alert" className="text-center text14Medium text-textSecondary">
      {children}
      <button type="button" className="ml-2 text-textLink" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
