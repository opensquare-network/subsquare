import ErrorMessage from "next-common/components/styled/errorMessage";

export default function ProposalCheckMessage({ exists, failed, retry }) {
  if (exists) {
    return (
      <ErrorMessage>
        This multisig proposal already exists on chain.
      </ErrorMessage>
    );
  }
  if (!failed) return null;
  return (
    <ErrorMessage role="alert">
      Failed to check for an existing multisig proposal.
      <button type="button" className="underline" onClick={retry}>
        Retry
      </button>
    </ErrorMessage>
  );
}
