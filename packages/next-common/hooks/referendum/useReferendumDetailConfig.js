import { useReferendaPallet } from "next-common/context/referenda/pallet";
import { getReferendumDetailConfig } from "next-common/utils/referendum/detailConfig";

export default function useReferendumDetailConfig() {
  return getReferendumDetailConfig(useReferendaPallet());
}
