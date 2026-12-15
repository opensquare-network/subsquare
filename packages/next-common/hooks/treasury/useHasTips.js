import { useContextApi } from "next-common/context/api";
import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";

export default function useHasTips() {
  const api = useContextApi();
  return !!api?.query?.[tipDetailConfig.pallet]?.[tipDetailConfig.storage];
}
