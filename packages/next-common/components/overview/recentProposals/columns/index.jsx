import Gov2TrackTag from "next-common/components/gov2/trackTag";
import PostListCardVotesSummaryBar from "next-common/components/postList/votesSummaryBar";
import Flex from "next-common/components/styled/flex";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { CHAIN } from "next-common/utils/constants";
import getChainSettings from "next-common/utils/consts/settings";
import Link from "next-common/components/link";
import { useEffect, useState } from "react";
import { formatTimeAgo } from "next-common/utils/viewfuncs/formatTimeAgo";
import PostListTreasuryAllSpends from "next-common/components/postList/treasuryAllSpends";
import getProposalAmount from "next-common/utils/post/getProposalAmount";
import { SpendRequestAmount } from "next-common/components/postList/columns/spendRequestAmount";

export {
  getProposalPostTitleColumn,
  getReferendumPostTitleColumn,
} from "next-common/components/postList/columns/title";

export function getVoteSummaryColumn(props) {
  return {
    name: "Vote Summary",
    headClassName: "sm:opacity-0 whitespace-nowrap",
    className: "w-6",
    cellRender(data) {
      const hasTally = data.onchainData?.tally || data.onchainData?.info?.tally;
      return (
        hasTally && (
          <Flex>
            <PostListCardVotesSummaryBar data={data} {...props} />
          </Flex>
        )
      );
    },
  };
}
export function getVoteSummaryColumnPlaceholder(props) {
  const { className } = getVoteSummaryColumn(props);

  return {
    className,
  };
}

export function getTrackColumn({ hrefPrefix = "", ...props }) {
  return {
    name: "Track",
    className: "w-40 text-left",
    cellRender(data) {
      return (
        <Link
          className="inline-flex"
          href={`${hrefPrefix}/${data.track}`}
          {...props}
        >
          <Gov2TrackTag name={data.trackName} id={data.track} />
        </Link>
      );
    },
  };
}

export function getRequestColumn() {
  return {
    name: "Request",
    className: "w-40 text-left",
    cellRender(data) {
      const { decimals, symbol } = getChainSettings(CHAIN);
      const { amount, spends } = getProposalAmount(data);

      if (amount != null) {
        return (
          <ValueDisplay
            className="text14Medium text-textPrimary"
            value={toPrecision(amount, decimals)}
            symbol={symbol}
          />
        );
      }

      if (spends) {
        return <PostListTreasuryAllSpends allSpends={spends} />;
      }

      return "--";
    },
  };
}

export function getSpendRequestColumn() {
  return {
    name: "Request",
    className: "w-40 text-left",
    cellRender(data) {
      return <SpendRequestAmount extractedTreasuryInfo={data.extracted} />;
    },
  };
}

function Time({ time }) {
  const [text, setText] = useState("");
  useEffect(() => setText(time), [time]);
  if (!text) {
    return null;
  }

  return (
    <span className="text14Medium text-textSecondary">
      {formatTimeAgo(text)}
    </span>
  );
}
export function getLastActivityColumn() {
  return {
    name: "Last Activity",
    className: "w-40 text-left",
    cellRender(data) {
      return data.time && <Time time={data.time} />;
    },
  };
}
