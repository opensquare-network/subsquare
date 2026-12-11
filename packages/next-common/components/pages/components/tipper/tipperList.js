import styled from "styled-components";
import { useWindowWidthContext } from "next-common/context/windowSize";
import SymbolBalance from "next-common/components/values/symbolBalance";
import Flex from "next-common/components/styled/flex";
import { StatisticTitleContainer } from "next-common/components/styled/containers/titleContainer";
import Statistics from "next-common/components/styled/paragraph/statistic";
import useTipMeta from "next-common/utils/hooks/useTipMeta";
import MemberLinks from "next-common/components/pages/components/motion/vote/memberLinks";
import useTipThreshold from "next-common/context/post/treasury/tip/tipThreshold";
import { SecondaryCardDetail } from "next-common/components/styled/containers/secondaryCard";
import AddressUser from "next-common/components/user/addressUser";
import { useState } from "react";
import dynamicPopup from "next-common/lib/dynamic/popup";

const MembersPopup = dynamicPopup(() =>
  import("next-common/components/pages/components/motion/vote/membersPopup"),
);

const NoTippers = styled.div`
  text-align: center;
  font-size: 12px;
  line-height: 140%;
  color: var(--textTertiary);
`;

const ItemsWrapper = styled.div`
  margin-top: 16px;
  padding: 8px 0px;
  > :not(:first-child) {
    margin-top: 8px;
  }
`;

const TipperItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  line-height: 100%;
  color: var(--textSecondary);
  > :last-child {
    white-space: nowrap;
  }
`;

function Items({ tips, windowWidth }) {
  if (tips.length === 0) {
    return (
      <ItemsWrapper>
        <NoTippers>No tippers</NoTippers>
      </ItemsWrapper>
    );
  }

  return (
    <ItemsWrapper>
      {tips.map(([address, amount]) => (
        <TipperItem key={address}>
          <AddressUser
            add={address}
            className="text12Medium text-textPrimary"
            {...(windowWidth > 1024 ? { maxWidth: 150 } : {})}
          />
          <div>
            <SymbolBalance value={amount} />
          </div>
        </TipperItem>
      ))}
    </ItemsWrapper>
  );
}

function Threshold({ tipsLength }) {
  const tipThreshold = useTipThreshold();

  return (
    <Statistics>
      {tipsLength}/{tipThreshold}
    </Statistics>
  );
}

export default function TipperList({ tipHash, snapshot }) {
  const windowWidth = useWindowWidthContext();
  const { tipMeta } = useTipMeta(tipHash);
  const tips = tipMeta?.tips || [];
  const [showTippers, setShowTippers] = useState(false);
  const description = snapshot?.historical
    ? snapshot.snapshot === "start"
      ? "Tippers at the block where this tip was proposed. The end block is unavailable."
      : "Tippers at the block where this tip ended."
    : "Current tippers for this ongoing tip.";

  return (
    <SecondaryCardDetail>
      <StatisticTitleContainer className="!px-0">
        <Flex>
          <span>Tippers</span>
          <Threshold tipsLength={tips.length} />
        </Flex>
      </StatisticTitleContainer>
      <Items tips={tips} windowWidth={windowWidth} />
      <MemberLinks
        membersPath="/council/members"
        membersLabel="tippers"
        onClick={() => setShowTippers(true)}
      />
      {showTippers && (
        <MembersPopup
          membersLabel="tippers"
          historical={snapshot?.historical}
          snapshot={snapshot?.snapshot}
          description={description}
          onClose={() => setShowTippers(false)}
        />
      )}
    </SecondaryCardDetail>
  );
}
