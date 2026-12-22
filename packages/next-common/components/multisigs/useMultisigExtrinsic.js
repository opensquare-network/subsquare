import { useCallback, useMemo, useState } from "react";
import { useContextApi } from "next-common/context/api";
import { chainApiHash } from "next-common/utils/chain";

export default function useMultisigExtrinsic() {
  const api = useContextApi();
  const [selection, setSelection] = useState(null);
  const setExtrinsic = useCallback(
    ({ data, isValid } = {}) => {
      // The editor can emit a transaction built before the API changed.
      setSelection(
        isValid && data && api && data.registry === api.registry
          ? { api, data }
          : null,
      );
    },
    [api],
  );
  const extrinsic = selection?.api === api ? selection?.data : null;
  const callHash = useMemo(
    () => extrinsic && chainApiHash(extrinsic.method.toHex()),
    [extrinsic],
  );
  return { extrinsic, callHash, setExtrinsic };
}
