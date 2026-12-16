import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";
import { useStorageQuery } from "./useSubStorage";

export default function useConditionalSubStorage(
  pallet,
  storage,
  params = [],
  options = {},
) {
  const conditionalApi = useConditionalContextApi();
  const { api = conditionalApi, skip, callback } = options;
  return useStorageQuery(api, pallet, storage, params, {
    skip,
    callback,
    mode: "query",
  });
}
