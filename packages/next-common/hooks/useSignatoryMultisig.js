import { fetchSignatoryMultisigs } from "next-common/services/relationships/multisig";
import { useAsync } from "react-use";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";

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

    return fetchSignatoryMultisigs(address);
  }, [address, isRelativesApiAvailable]);

  return {
    result: error ? null : result ?? null,
    loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
