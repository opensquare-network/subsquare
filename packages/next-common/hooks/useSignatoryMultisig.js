import { backendApi } from "next-common/services/nextApi";
import { useAsync } from "react-use";
import { useIsRelativesApiAvailable } from "next-common/hooks/useIsPureProxy";

export default function useSignatoryMultisig(address) {
  const isRelativesApiAvailable = useIsRelativesApiAvailable(address);

  const {
    value: result,
    loading,
    error,
  } = useAsync(async () => {
    if (!isRelativesApiAvailable) {
      return null;
    }

    const resp = await backendApi.fetch(
      `/multisig/signatories/${address}/addresses`,
    );
    if (resp?.error) {
      throw new Error(
        resp.error.message || "Failed to load signatory multisig",
      );
    }
    const list = resp?.result ?? [];
    return {
      multisigAddresses: list,
      total: list.length,
    };
  }, [address, isRelativesApiAvailable]);

  return {
    result: error ? null : result ?? null,
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
