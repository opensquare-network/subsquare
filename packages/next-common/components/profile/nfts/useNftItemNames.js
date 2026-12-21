import { requestItemNames } from "./nftNames";
import useNftNames from "./useNftNames";

export default function useNftItemNames(collectionId, itemIds) {
  return useNftNames(itemIds, requestItemNames, collectionId);
}
