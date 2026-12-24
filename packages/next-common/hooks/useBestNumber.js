import { useContextApi } from "next-common/context/api";
import { useChainSettings } from "next-common/context/chain";
import useBestHeight from "./chain/useBestHeight";
import { useStorageQuery } from "./common/useSubStorage";

export default function useBestNumber() {
  const api = useContextApi();
  const { assethubMigration } = useChainSettings();
  const isMigrated = assethubMigration?.migrated;
  const bestHeight = useBestHeight(isMigrated ? null : api);
  const { result: relayHeight } = useStorageQuery(
    api,
    "parachainSystem",
    "lastRelayChainBlockNumber",
    [],
    { mode: "query", skip: !isMigrated },
  );

  return isMigrated ? relayHeight?.toNumber() : bestHeight;
}
