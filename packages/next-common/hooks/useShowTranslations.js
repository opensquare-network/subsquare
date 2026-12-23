import { useChainSettings } from "next-common/context/chain";
import { usePostResource } from "next-common/context/post";

export default function useShowTranslations() {
  const chainSettings = useChainSettings();
  const showTranslations = usePostResource()?.capabilities?.showTranslations;
  return showTranslations?.(chainSettings?.translations) ?? false;
}
