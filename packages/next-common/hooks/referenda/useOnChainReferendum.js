import { isValidIntegerIndex } from "next-common/utils/isValidIntegerIndex";
import useSubStorage from "../common/useSubStorage";

export default function useOnChainReferendum(referendumIndex) {
  const { result, loading } = useSubStorage(
    "referenda",
    "referendumInfoFor",
    [referendumIndex],
    { skip: !isValidIntegerIndex(referendumIndex) },
  );
  return {
    referendumInfo: result?.unwrapOr(null) ?? null,
    isLoading: loading,
    isLoaded: result != null,
  };
}
