import { CHAIN } from "next-common/utils/constants";
import getChainSettings from "../settings";

export default function supportsDelegation() {
  const chainSettings = getChainSettings(CHAIN);
  const {
    modules: { referenda: hasReferenda, democracy },
  } = chainSettings;
  const hasDemocracy = democracy && !democracy?.archived;

  return Boolean(hasReferenda || hasDemocracy);
}
