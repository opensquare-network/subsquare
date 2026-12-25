import React from "react";
import Signer from "./signerField";

export default function VotingBalanceSigner({ query, ...props }) {
  const { balance, isLoading, failed, refresh } = query;
  return (
    <>
      <Signer
        {...props}
        balance={balance}
        isBalanceLoading={balance == null && !isLoading ? undefined : isLoading}
      />
      {failed && (
        <div role="alert">
          Failed to load voting balance.{" "}
          <button type="button" className="text-theme500" onClick={refresh}>
            Retry
          </button>
        </div>
      )}
    </>
  );
}
