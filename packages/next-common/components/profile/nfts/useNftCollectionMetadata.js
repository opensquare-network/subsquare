import { requestCollectionNames } from "./nftNames";
import useNftNames from "./useNftNames";

export default function useNftCollectionMetadata(collections) {
  const ids = collections?.map(({ collectionId }) => collectionId);
  return useNftNames(ids, requestCollectionNames);
}
