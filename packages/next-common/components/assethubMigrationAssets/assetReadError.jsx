import React from "react";

export default function AssetReadError({ retry, foreign = false }) {
  return (
    <div role="alert" className="text14Medium text-textSecondary">
      {foreign ? "Failed to load foreign assets." : "Failed to load assets."}{" "}
      <button type="button" className="text-theme500" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
