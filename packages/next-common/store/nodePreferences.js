import { random } from "lodash-es";
import storage from "next-common/utils/safeLocalStorage";

export function getInitialNodeSelection(chain, candidateUrls) {
  if (!candidateUrls.length) throw new Error(`Can not find nodes for ${chain}`);

  try {
    const currentNode = storage.getItem(`nodeUrl-${chain}`);
    if (currentNode && candidateUrls.includes(currentNode)) {
      return {
        currentNode,
        autoSwitch: storage.getItem(`autoSwitch-${chain}`) !== "false",
      };
    }
  } catch {
    // Storage can be unavailable during SSR or in private browsing.
  }

  const index = random(Math.min(2, candidateUrls.length - 1));
  return { currentNode: candidateUrls[index], autoSwitch: true };
}

export function saveNodePreferences(chain, autoSwitch, url) {
  try {
    if (url && !storage.setItem(`nodeUrl-${chain}`, url)) return false;
    return storage.setItem(`autoSwitch-${chain}`, autoSwitch);
  } catch {
    // Keep the in-memory selection when browser storage is blocked.
    return false;
  }
}

export function clearNodePreferences(chain) {
  storage.removeItem(`nodeUrl-${chain}`);
  storage.removeItem(`autoSwitch-${chain}`);
}
