import { useOnchainData, usePostResource } from "next-common/context/post";
import { useCuratorMultisigAddress } from "./useCuratorMultisigAddress";

export default function useBountyCurator() {
  const { getCurator } = usePostResource().capabilities.bounty;
  const curator = getCurator(useOnchainData());
  const params = useCuratorMultisigAddress(curator);
  return { curator, params };
}
