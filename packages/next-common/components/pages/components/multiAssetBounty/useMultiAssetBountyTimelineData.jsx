import React, { useMemo } from "react";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import { MultiAssetBountyTag } from "next-common/components/tags/state/treasury";
import sortTimeline from "next-common/utils/timeline/sort";
import AddressUser from "next-common/components/user/addressUser";
import { omit } from "lodash-es";
import AssetDisplay from "next-common/components/treasury/multiAssetBounty/assetDisplay";
import { useChain } from "next-common/context/chain";
import { extractAddressFromXcmAccountLocation } from "next-common/utils/xcm/address";

function renderAddressUser(value, chain) {
  const address = extractAddressFromXcmAccountLocation(value, chain);
  return address ? <AddressUser add={address} /> : undefined;
}

const getTimelineData = (args = {}, method, chain) => {
  switch (method) {
    case "BountyCreated":
      return {
        ...omit(args, ["metadata", "value", "assetKind"]),
        value: <AssetDisplay value={args.value} assetKind={args.assetKind} />,
        curator: renderAddressUser(args.curator, chain),
      };
    case "CuratorProposed":
      return {
        Curator: renderAddressUser(args.curator, chain),
      };
    case "BountyBecameActive":
      return {
        ...args,
        curator: renderAddressUser(args.curator, chain),
      };
    case "BountyAwarded":
      return {
        Beneficiary: renderAddressUser(args.beneficiary, chain),
      };
    case "BountyValueIncreased":
      return {
        "Old Value": (
          <AssetDisplay value={args.oldValue} assetKind={args.assetKind} />
        ),
        "New Value": (
          <AssetDisplay value={args.newValue} assetKind={args.assetKind} />
        ),
      };
    case "BountyPayoutProcessed":
      return {
        Beneficiary: renderAddressUser(args.beneficiary, chain),
        value: <AssetDisplay value={args.value} assetKind={args.assetKind} />,
      };
  }
  return args;
};

export default function useMultiAssetBountyTimelineData(bounty) {
  const chain = useChain();

  return useMemo(() => {
    const data = (bounty?.timeline || []).map((item) => {
      const method = item.method ?? item.name;
      const indexer = item.extrinsicIndexer ?? item.indexer;
      return {
        indexer,
        time: formatTime(indexer?.blockTime),
        status: { Tag: MultiAssetBountyTag, value: method },
        data: getTimelineData(item.args, method, chain),
      };
    });

    return sortTimeline(data);
  }, [bounty, chain]);
}
