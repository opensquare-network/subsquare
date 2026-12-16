import { useEffect, useState } from "react";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import queryPreimageAtBlock from "./query";

export default function useBlockPreimage(hash, len) {
  const api = useConditionalContextApi();
  const error = useConditionalContextApiError();
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!api || !hash || error) return;
    let cancelled = false;
    async function load() {
      let call = null;
      let hex;
      try {
        let raw;
        if (len == null) {
          raw = await queryPreimageAtBlock(api, hash);
        } else {
          const value = await api.query?.preimage?.preimageFor?.([hash, len]);
          if (value?.isSome) raw = value.unwrap();
        }
        if (!cancelled && raw) {
          call = api.registry.createType("Proposal", raw);
          if (len != null) hex = raw.toHex();
        }
      } catch {
        // Some historical runtimes lack this storage or cannot decode the call.
      }
      if (!cancelled) setResult({ api, hash, len, call, hex });
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [api, error, hash, len]);

  const current =
    result &&
    result.api === api &&
    result.hash === hash &&
    result.len === len &&
    !error;
  return {
    preimage: current ? result.call : null,
    hex: current ? result.hex : null,
    isLoading: !!hash && !error && !current,
  };
}
