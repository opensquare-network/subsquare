import React from "react";
import {
  Wrapper,
  Footer,
  FooterWrapper,
  HeadWrapper,
  ContentWrapper,
} from "next-common/components/postList/styled";
import {
  PostItemBanner,
  PostItemTitle,
  PostItemUser,
  PostItemTime,
  PostItemCommentCount,
  PostItemMalicious,
  PostItemAISummary,
  PostItemAmount,
  PostItemDemocracyTag,
  PostItemTreasuryTag,
} from "next-common/components/postList/common";
import Divider from "next-common/components/styled/layout/divider";
import { TreasuryTag } from "next-common/components/tags/state/treasury";

export default function PostItem({ data }) {
  return (
    <Wrapper>
      <ContentWrapper>
        <HeadWrapper>
          <PostItemTitle data={data} href={data?.detailLink} />
          <PostItemAmount
            amount={data?.value}
            blockHeight={data?.indexer?.blockHeight}
          />
        </HeadWrapper>
        <Divider margin={12} />
        <FooterWrapper>
          <Footer>
            <PostItemUser data={data} />
            <PostItemTreasuryTag isTreasury={data.isTreasury} />
            <PostItemDemocracyTag isDemocracy={data.isDemocracy} />
            <PostItemTime data={data} />
            <PostItemCommentCount data={data} />
            <PostItemMalicious isMalicious={data?.isMalicious} />
            <PostItemAISummary data={data} />
          </Footer>
          <TreasuryTag state={data.status} />
        </FooterWrapper>
      </ContentWrapper>
      <PostItemBanner bannerCid={data?.bannerCid} />
    </Wrapper>
  );
}
