import { isNil } from "lodash-es";
import {
  PostItemAmount,
  PostItemProposalMethod,
  PostItemSpends,
} from "next-common/components/postList/common";

export default function ReferendumPostItemTitleValue({ data, showFaitPrice }) {
  const { onchainData, value } = data;
  const amount = onchainData?.isTreasury
    ? onchainData?.treasuryInfo?.amount
    : value;

  if (!isNil(amount)) {
    return (
      <PostItemAmount
        amount={amount}
        blockHeight={data.indexer?.blockHeight}
        showFaitPrice={showFaitPrice}
      />
    );
  }

  if (onchainData?.allSpends?.length) {
    return (
      <PostItemSpends
        spends={onchainData.allSpends}
        showFaitPrice={showFaitPrice}
      />
    );
  }

  if (onchainData?.allFundBounties?.length) {
    return (
      <PostItemSpends
        spends={onchainData.allFundBounties}
        showFaitPrice={showFaitPrice}
      />
    );
  }

  return <PostItemProposalMethod method={onchainData?.proposal?.method} />;
}
