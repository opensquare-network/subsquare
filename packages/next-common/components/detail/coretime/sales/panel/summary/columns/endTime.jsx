import SummaryItem from "next-common/components/summary/layout/item";
import { SummaryColumnGap } from "next-common/components/coretime/salePanel/summary/common";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import { formatBlockHeight } from "next-common/components/coretime/sales/history/timeRange";
import useCoretimeTime from "next-common/components/coretime/hooks/useCoretimeTime";
import { isNil } from "lodash-es";
import ExplorerLink from "next-common/components/links/explorerLink";

export default function EndTime() {
  const { formatDate, formatTime } = useCoretimeTime();
  const { endIndexer } = useCoretimeSale();
  const { blockTime, blockHeight } = endIndexer || {};

  if (isNil(blockTime) || isNil(blockHeight)) {
    return null;
  }

  return (
    <SummaryColumnGap>
      <SummaryItem title="End Time">
        <div className="space-y-1">
          <div>
            {formatDate(blockTime)}{" "}
            <span className="text-textTertiary">{formatTime(blockTime)}</span>
          </div>
          <div className="text12Medium text-textSecondary hover:underline">
            <ExplorerLink indexer={endIndexer} style={{ display: "inline" }}>
              {formatBlockHeight(blockHeight)}
            </ExplorerLink>
          </div>
        </div>
      </SummaryItem>
    </SummaryColumnGap>
  );
}
