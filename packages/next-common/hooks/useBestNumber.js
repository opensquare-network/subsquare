import { useContextApi } from "next-common/context/api";
import { useChainSettings } from "next-common/context/chain";
import { getRelayChainBlockNumber } from "next-common/utils/ahm";
import { useCallback } from "react";
import useBestHeight from "./chain/useBestHeight";
import useAsyncQuery from "./useAsyncQuery";

export default function useBestNumber() {
  const api = useContextApi();
  const { assethubMigration } = useChainSettings();
  const isMigrated = assethubMigration?.migrated;
  const bestHeight = useBestHeight(isMigrated ? null : api);
  const loadRelayHeight = useCallback(
    () => getRelayChainBlockNumber(api),
    [api],
  );
  const relayHeight = useAsyncQuery(isMigrated && api ? loadRelayHeight : null);

  return isMigrated ? relayHeight?.value : bestHeight;
}
