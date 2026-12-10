import { ClosedTag } from "next-common/components/tags/state/styled";
import { isNil } from "lodash-es";
import {
  PostItemAmount,
  PostItemAISummary,
  PostItemBanner,
  PostItemCommentCount,
  PostItemDemocracyTag,
  PostItemLabel,
  PostItemLayout,
  PostItemMalicious,
  PostItemProposalMethod,
  PostItemSpends,
  PostItemTime,
  PostItemTitle,
  PostItemTreasuryTag,
  PostItemUser,
} from "./common";

function DefaultPostItemTitleExtra({ data }) {
  const { onchainData, value } = data;
  const amount = onchainData?.isTreasury
    ? onchainData?.treasuryInfo?.amount
    : value;

  if (!isNil(amount)) {
    return (
      <PostItemAmount amount={amount} blockHeight={data.indexer?.blockHeight} />
    );
  }

  const spends = onchainData?.allSpends?.length
    ? onchainData.allSpends
    : onchainData?.allFundBounties;
  if (spends?.length) {
    return <PostItemSpends spends={spends} />;
  }

  return <PostItemProposalMethod method={onchainData?.proposal?.method} />;
}

export default function DefaultPostItem({ data }) {
  if (!data) {
    return null;
  }

  return (
    <PostItemLayout
      header={
        <>
          <PostItemTitle data={data} href={data.detailLink} />
          <DefaultPostItemTitleExtra data={data} />
        </>
      }
      metadata={
        <>
          <PostItemUser data={data} />
          <PostItemTreasuryTag isTreasury={data.isTreasury} />
          <PostItemDemocracyTag isDemocracy={data.isDemocracy} />
          <PostItemTime data={data} />
          <PostItemCommentCount data={data} />
          <PostItemLabel labels={data.labels} />
          <PostItemMalicious isMalicious={data.isMalicious} />
          <PostItemAISummary data={data} />
        </>
      }
      status={data.status && <ClosedTag>{data.status}</ClosedTag>}
      banner={<PostItemBanner bannerCid={data.bannerCid} />}
    />
  );
}
