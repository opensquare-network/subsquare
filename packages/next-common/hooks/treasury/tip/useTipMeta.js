import useSubStorage from "next-common/hooks/common/useSubStorage";
import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";

export default function useTipMeta({ hash, meta }, finished) {
  // A later tip may reuse the hash. Historical views must use the indexed votes.
  const { result } = useSubStorage(
    tipDetailConfig.pallet,
    tipDetailConfig.storage,
    [finished ? null : hash],
    { skip: finished || !hash },
  );
  const live = result?.toJSON();
  return live ?? meta;
}
