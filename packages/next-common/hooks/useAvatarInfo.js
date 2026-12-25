import { useCallback, useSyncExternalStore } from "react";
import { getCachedAvatar, subscribeAvatar } from "next-common/services/avatar";

export { refreshAvatar } from "next-common/services/avatar";

export default function useAvatarInfo(address) {
  const subscribe = useCallback(
    (notify) => subscribeAvatar(address, notify),
    [address],
  );
  const avatar = useSyncExternalStore(
    subscribe,
    () => getCachedAvatar(address),
    () => null,
  );
  return [avatar, avatar != null];
}
