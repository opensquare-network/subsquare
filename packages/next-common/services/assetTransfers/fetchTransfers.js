import { request } from "graphql-request";
import { assetVersion, attachMetadata, foreignAssetId } from "./metadata";
import {
  assetTransfersQuery,
  assetMetadataQuery,
  foreignAssetTransfersQuery,
  foreignAssetMetadataQuery,
} from "./queries";

function fetchPage({ url, address, page, pageSize, signal }, document) {
  return request({
    url,
    document,
    variables: { address, limit: pageSize, offset: page * pageSize },
    signal,
  });
}

export async function fetchAssetTransfers(options) {
  const { url, signal } = options;
  const response = await fetchPage(options, assetTransfersQuery);
  signal?.throwIfAborted();
  const { transfers, total } = response?.assetTransfers ?? {};

  async function readMetadata({ assetId, assetHeight }) {
    const result = await request({
      url,
      document: assetMetadataQuery,
      variables: { id: assetId, height: assetHeight },
      signal,
    });
    return result?.asset?.metadata;
  }

  const value = await attachMetadata(
    transfers ?? [],
    assetVersion,
    readMetadata,
    signal,
  );
  return { value, total: total ?? 0 };
}

export async function fetchForeignAssetTransfers(options) {
  const { url, signal } = options;
  const response = await fetchPage(options, foreignAssetTransfersQuery);
  signal?.throwIfAborted();
  const { transfers, total } = response?.foreignAssetTransfers ?? {};

  async function readMetadata({ assetId }) {
    const result = await request({
      url,
      document: foreignAssetMetadataQuery,
      variables: { assetId },
      signal,
    });
    const { location, metadata } = result?.foreignAsset ?? {};
    return { location, ...metadata };
  }

  const value = await attachMetadata(
    transfers ?? [],
    foreignAssetId,
    readMetadata,
    signal,
  );
  return { value, total: total ?? 0 };
}
