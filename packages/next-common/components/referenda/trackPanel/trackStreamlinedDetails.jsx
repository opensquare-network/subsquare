import React, { memo } from "react";
import { isNil, startCase } from "lodash-es";
import { Wrapper, LineBox, LineTitle, LineValue, Divider } from "./lineItem";
import { useChainSettings } from "next-common/context/chain";
import { useSelector } from "react-redux";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import { estimateBlocksTime, toPrecision } from "next-common/utils";
import ValueDisplay from "next-common/components/valueDisplay";
import { SummaryGreyText } from "next-common/components/summary/styled";

function DepositRow({ title, amount }) {
  const { decimals, symbol } = useChainSettings();

  if (isNil(amount)) return null;

  return (
    <LineBox>
      <LineTitle title={title} />
      <LineValue>
        <span>
          <ValueDisplay value={toPrecision(amount, decimals)} symbol={symbol} />
        </span>
      </LineValue>
    </LineBox>
  );
}

function TrackStreamlinedDetails({ trackDetails, activeCount }) {
  const blockTime = useSelector(blockTimeSelector);

  if (isNil(trackDetails)) return null;

  const {
    id,
    name,
    description,
    maxDeciding,
    preparePeriod,
    decisionPeriod,
    confirmPeriod,
    submissionDeposit,
    decisionDeposit,
    minEnactmentPeriod,
  } = trackDetails;

  const preparePeriodBlockTime = estimateBlocksTime(
    preparePeriod,
    blockTime,
  ).split(" ");
  const decisionPeriodBlockTime = estimateBlocksTime(
    decisionPeriod,
    blockTime,
  ).split(" ");
  const confirmPeriodBlockTime = estimateBlocksTime(
    confirmPeriod,
    blockTime,
  ).split(" ");
  const minEnactPeriodBlockTime = estimateBlocksTime(
    minEnactmentPeriod,
    blockTime,
  ).split(" ");

  return (
    <Wrapper className="w-[320px] shadow-200 bg-neutral100">
      <p className="text16Bold text-textPrimary leading-6">{`[${
        id ?? "-"
      }] Origin: ${startCase(name) ?? "-"}`}</p>
      <p className="text14Medium text-textSecondary">{description ?? "-"}</p>
      <Divider className="my-3" />
      <LineBox>
        <LineTitle title="Capacity" />
        <LineValue>
          <span>{activeCount}</span>
          <SummaryGreyText>{` / ${maxDeciding ?? ""}`}</SummaryGreyText>
        </LineValue>
      </LineBox>
      <LineBox>
        <LineTitle title="Confirm Period" />
        <LineValue>
          <span>
            {`${confirmPeriodBlockTime?.[0] || 0}${
              confirmPeriodBlockTime[1] ?? ""
            }`}
          </span>
        </LineValue>
      </LineBox>
      <LineBox>
        <LineTitle title="Prepare Period" />
        <LineValue>
          <span>
            {`${preparePeriodBlockTime?.[0] || 0}${
              preparePeriodBlockTime[1] ?? ""
            }`}
          </span>
        </LineValue>
      </LineBox>
      <LineBox>
        <LineTitle title="Decision Period" />
        <LineValue>
          <span>
            {`${decisionPeriodBlockTime?.[0] || 0}${
              decisionPeriodBlockTime[1] ?? ""
            }`}
          </span>
        </LineValue>
      </LineBox>
      <LineBox>
        <LineTitle title="Min Enact Period" />
        <LineValue>
          <span>
            {`${minEnactPeriodBlockTime?.[0] || 0}${
              minEnactPeriodBlockTime[1] ?? ""
            }`}
          </span>
        </LineValue>
      </LineBox>
      <DepositRow title="Submission Deposit" amount={submissionDeposit} />
      <DepositRow title="Decision Deposit" amount={decisionDeposit} />
    </Wrapper>
  );
}

export default memo(TrackStreamlinedDetails);
