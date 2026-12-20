import { retainChainApi } from "next-common/services/chain/sharedChainApi";

// Submitting a transaction closes its popup before the status subscription ends.
// Limit the extra lease in case a dropped transaction never reports a result.
const STATUS_TIMEOUT = 5 * 60_000;

export default function retainSubmittedApi(api) {
  const release = retainChainApi(api);
  if (!release) return;

  const timeout = setTimeout(release, STATUS_TIMEOUT);
  return () => {
    clearTimeout(timeout);
    release();
  };
}
