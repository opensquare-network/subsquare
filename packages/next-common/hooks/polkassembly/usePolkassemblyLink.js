import { usePost, usePostResource } from "next-common/context/post";
import { useChainSettings } from "next-common/context/chain";

export default function usePolkassemblyLink() {
  const { usePolkassemblyBackupData } = useChainSettings();
  const post = usePost();
  const getLink = usePostResource()?.capabilities?.getPolkassemblyLink;
  return usePolkassemblyBackupData ? null : getLink?.(post);
}
