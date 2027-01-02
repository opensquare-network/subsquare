import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useChain } from "next-common/context/chain";
import { useCollectivesSection } from "next-common/context/collectives/collectives";
import { getFellowshipMinRankOfClass } from "next-common/context/post/fellowship/useMaxVoters";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import { isCollectivesChain } from "next-common/utils/chain";
import { isSameAddress } from "next-common/utils/isSameAddress";

export const proposerRequired =
  "Only rank 3+ members and accounts on the Fellowship proposer list can submit.";

export function useFellowshipProposer(address, trackId) {
  const chain = useChain();
  const section = useCollectivesSection();
  const enabled = isCollectivesChain(chain) && section === "fellowship";

  const { result: member } = useSubStorage(
    "fellowshipCollective",
    "members",
    [address],
    { skip: !enabled || !address },
  );
  const rank = member?.unwrapOr(null)?.rank.toNumber();
  const { result } = useSubStorage(
    "parameters",
    "parameters",
    [{ fellowship: "AllowedProposers" }],
    { skip: !enabled || !address || rank >= 3 },
  );
  const allowed = result?.toJSON()?.fellowship?.allowedProposers;
  const listed =
    Array.isArray(allowed) &&
    allowed.some((account) => isSameAddress(account, address));

  return {
    enabled,
    canSubmit: rank >= 3 || listed,
    canVote: trackId != null && rank >= getFellowshipMinRankOfClass(trackId),
  };
}

export function useSignerProposer(trackId) {
  const signer = useSignerAccount();
  return useFellowshipProposer(signer?.realAddress, trackId);
}
