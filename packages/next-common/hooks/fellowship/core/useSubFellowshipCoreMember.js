import { useMemo } from "react";
import useSubStorage from "next-common/hooks/common/useSubStorage";

export default function useSubFellowshipCoreMember(
  address,
  pallet = "fellowshipCore",
) {
  const { loading, result } = useSubStorage(pallet, "member", [address], {
    skip: !address,
  });
  const member = useMemo(
    () => (result?.isSome ? result.unwrap().toJSON() : null),
    [result],
  );

  return { isLoading: loading, member };
}
