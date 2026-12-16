import useSubStorage from "next-common/hooks/common/useSubStorage";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";

export default function useSubCollectiveRank(
  address,
  pallet = "fellowshipCollective",
) {
  const api = useConditionalContextApi();

  const { loading, result } = useSubStorage(pallet, "members", [address], {
    api,
    skip: !address,
  });
  const rank = result?.isSome
    ? result.unwrap().rank.toNumber()
    : loading
    ? undefined
    : null;
  return { rank, loading };
}
