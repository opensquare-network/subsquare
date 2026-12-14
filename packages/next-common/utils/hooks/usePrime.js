import { useContextApi } from "next-common/context/api";
import useCollectiveValue from "./collectives/useCollectiveValue";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";

export default function usePrime() {
  const api = useContextApi();
  return useCollectiveValue(api, "prime").value;
}

export function useConditionalContextPrime() {
  const api = useConditionalContextApi();
  return useCollectiveValue(api, "prime").value;
}
