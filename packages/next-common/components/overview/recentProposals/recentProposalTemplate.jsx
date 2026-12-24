import AccordionCard from "next-common/components/styled/containers/accordionCard";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import Tabs from "next-common/components/tabs";
import { cn } from "next-common/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next-common/components/link";
import Pagination from "next-common/components/pagination";
import { backendApi } from "next-common/services/nextApi";
import { recentProposalFetchParams } from "next-common/services/serverSide/recentProposals";
import { isNil } from "lodash-es";
import { useUpdateEffect } from "react-use";
import { first } from "lodash-es";
import DataList from "next-common/components/dataList";

export default function RecentProposalTemplate({
  name = "",
  icon,
  pathname,
  activeCount,
  items = [],
}) {
  const activeItems = (items || []).filter((item) => item.activeCount);

  const titleLink =
    first(activeItems)?.pathname ?? first(items)?.pathname ?? pathname;

  let title = (
    <div
      className={cn(
        "flex items-center",
        "text14Bold text-textPrimary capitalize",
      )}
    >
      <span className="mr-2 [&_svg_path]:fill-textSecondary">{icon}</span>
      <span className="group-hover/title:underline">
        {name?.toLowerCase?.()}
      </span>
      <span className="text14Medium text-textTertiary ml-1">{activeCount}</span>
    </div>
  );

  if (titleLink) {
    title = (
      <Link
        href={titleLink}
        className="group/title cursor-pointer"
        onClick={(e) => e.stopPropagation()}
      >
        {title}
      </Link>
    );
  }

  const [activeTabValue, setActiveTabValue] = useState(
    first(activeItems)?.name,
  );
  const tabs = activeItems.map((m) => {
    return {
      value: m.name,
      label: m.name,
      tooltip: m.tooltip,
      activeCount: m.activeCount,
      content: <TableTemplate {...m} active={activeTabValue === m.name} />,
    };
  });

  if (!activeCount) {
    return <SecondaryCard className="flex">{title}</SecondaryCard>;
  }

  return (
    <AccordionCard title={title} defaultOpen>
      <Tabs
        tabs={tabs}
        activeTabValue={activeTabValue}
        onTabClick={(tab) => setActiveTabValue(tab.value)}
      />
    </AccordionCard>
  );
}

function TableTemplate({ active, columns, api, formatter = (i) => i }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(api?.initData);
  const [loading, setLoading] = useState(!api?.initData);

  const pendingRequest = useRef(null);

  const fetchData = useCallback(() => {
    if (!api?.path) {
      return;
    }

    const request = backendApi.fetch(api.path, {
      ...api.params,
      page,
      ...recentProposalFetchParams,
    });
    pendingRequest.current = request;
    request
      .then((resp) => {
        if (pendingRequest.current === request && resp.result) {
          setResult(resp.result);
        }
      })
      .finally(() => {
        if (pendingRequest.current === request) {
          pendingRequest.current = null;
          setLoading(false);
        }
      });
  }, [api, page]);

  useEffect(() => {
    if (active && isNil(result) && !pendingRequest.current) {
      fetchData();
    }
  }, [active, result, fetchData]);

  useUpdateEffect(fetchData, [page]);

  const rows = result?.items?.map((item) => {
    const formattedItem = formatter(item);
    return columns.map((col) =>
      col.cellRender?.(formattedItem, item, result.items),
    );
  });

  return (
    <div>
      <DataList
        columns={columns}
        loading={loading}
        rows={rows}
        noDataText="No active proposals"
      />

      {!isNil(result?.page) && (
        // pagination itself has `pt-2`(8px)
        <div className="mt-2">
          <Pagination
            page={page}
            pageSize={recentProposalFetchParams.pageSize}
            buttonMode
            total={result?.total || 0}
            onPageChange={(e, newPage) => {
              e.preventDefault();
              setPage(newPage);
            }}
          />
        </div>
      )}

      {api?.viewAllLink && (
        <div className="flex grow justify-end mt-[24px]">
          <a
            className="text14Medium text-theme500 "
            href={api?.viewAllLink}
            target="_blank"
            rel="noreferrer"
          >
            View all
          </a>
        </div>
      )}
    </div>
  );
}
