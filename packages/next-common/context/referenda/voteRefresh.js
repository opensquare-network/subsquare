import { isSameAddress } from "next-common/utils/isSameAddress";
import normalizeReferendaVote from "next-common/components/myvotes/referenda/normalizeVote";

// Read the exact vote before proxy or multisig wrapping. An unknown codec
// must not interrupt submission or count as a removal.
export function getSubmittedVote(tx) {
  try {
    return normalizeReferendaVote(tx.method.args[1]);
  } catch {
    return undefined;
  }
}

function directVote(votes, account) {
  return (
    votes?.find((v) => !v.isDelegating && v.account === account) ??
    votes?.find((v) => !v.isDelegating && isSameAddress(v.account, account))
  );
}

// Check raw records before zero-value votes are hidden and split votes
// expanded. Absence only confirms removal if we saw the vote disappear.
export function expectVote({ account, vote }, previousVotes) {
  if (!account || vote === undefined) return () => false;

  if (vote === null) {
    let seen = Boolean(directVote(previousVotes, account));
    return (votes) => {
      if (!directVote(votes, account)) return seen;
      seen = true;
      return false;
    };
  }

  return (votes) => {
    const current = directVote(votes, account);
    if (!current) return false;

    return Object.entries(vote).every(([key, value]) => current[key] === value);
  };
}
