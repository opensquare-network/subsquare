import React from "react";
import { useSelector } from "react-redux";
import { democracyVotingStatusSelector } from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";

const messages = {
  subscriptionFailed: "Failed to subscribe to Democracy votes.",
  targetFailed: "Failed to load delegated votes.",
  detailsFailed: "Some voting details are unavailable.",
  postsFailed: "Failed to load referendum titles.",
};

export default function VotingError({ retry }) {
  const status = useSelector(democracyVotingStatusSelector);
  return <VotingErrorNotice status={status} retry={retry} />;
}

export function VotingErrorNotice({ status, retry }) {
  if (!messages[status]) return null;
  return (
    <div role="alert" className="text14Medium text-textSecondary">
      {messages[status]}{" "}
      <button type="button" className="text-theme500" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
