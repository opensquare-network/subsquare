import { gql } from "graphql-request";

export const assetTransfersQuery = gql`
  query MyQuery($limit: Int!, $offset: Int!, $address: String!) {
    assetTransfers(limit: $limit, offset: $offset, address: $address) {
      transfers {
        assetId
        assetHeight
        balance
        from
        to
        indexer {
          blockHeight
          extrinsicIndex
          eventIndex
          blockTime
        }
      }
      total
    }
  }
`;

export const assetMetadataQuery = gql`
  query MyQuery($id: Int!, $height: Int!) {
    asset(id: $id, height: $height) {
      metadata {
        decimals
        symbol
      }
    }
  }
`;

export const foreignAssetTransfersQuery = gql`
  query MyQuery($limit: Int!, $offset: Int!, $address: String!) {
    foreignAssetTransfers(limit: $limit, offset: $offset, address: $address) {
      total
      limit
      offset
      transfers {
        assetId
        balance
        from
        to
        indexer {
          blockHash
          blockHeight
          blockTime
          chain
          eventIndex
          extrinsicIndex
        }
      }
    }
  }
`;

export const foreignAssetMetadataQuery = gql`
  query MyQuery($assetId: String!) {
    foreignAsset(id: $assetId) {
      location
      metadata {
        decimals
        deposit
        isFrozen
        name
        symbol
      }
    }
  }
`;
