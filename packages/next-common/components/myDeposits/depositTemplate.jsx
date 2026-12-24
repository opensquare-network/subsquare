import AccordionCard from "next-common/components/styled/containers/accordionCard";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import Tabs from "next-common/components/tabs";
import { cn } from "next-common/utils";
import { useEffect, useRef, useState } from "react";
import Link from "next-common/components/link";
import { recentProposalFetchParams } from "next-common/services/serverSide/recentProposals";
import { first } from "lodash-es";
import Pagination from "next-common/components/pagination";
import Loading from "next-common/components/loading";
import SecondaryButton from "next-common/lib/button/secondary";
import DataList from "../dataList";

const loadingContent = (
  <div className="mt-4 mb-2 flex justify-center">
    <Loading size={24} />
  </div>
);

export function DepositTitle({ title, icon, extra = null }) {
  return (
    <div
      className={cn(
        "flex items-center",
        "text14Bold text-textPrimary capitalize",
      )}
    >
      <span className="mr-2 [&_svg_path]:fill-textSecondary">{icon}</span>
      <span className="group-hover/title:underline">
        {title?.toLowerCase?.()}
      </span>
      {extra}
    </div>
  );
}

export default function DepositTemplate({
  name = "",
  icon,
  pathname,
  activeCount,
  items = [],
  children,
  loading,
  error,
  onRetry,
  extra,
}) {
  const activeItems = (items || []).filter((item) => item.activeCount);

  const firstActiveItem = first(activeItems);
  const titleLink = firstActiveItem?.pathname ?? pathname;

  let title = (
    <DepositTitle
      title={name}
      icon={icon}
      extra={
        <span className="text14Medium text-textTertiary ml-1">
          {activeCount}
        </span>
      }
    />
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

  const [selection, setSelection] = useState(firstActiveItem?.name);
  const activeTabValue = activeItems.some((item) => item.name === selection)
    ? selection
    : firstActiveItem?.name;
  useEffect(() => {
    if (selection !== activeTabValue) {
      setSelection(activeTabValue);
    }
  }, [selection, activeTabValue]);

  const tabs = activeItems.map((m) => {
    return {
      value: m.name,
      label: m.name,
      activeCount: m.activeCount,
      lazy: true,
      content: <TableTemplate {...m} active={activeTabValue === m.name} />,
    };
  });

  if (error) {
    return (
      <SecondaryCard>
        <div className="flex">{title}</div>

        <div
          className="mt-4 flex items-center gap-3 text14 text-textTertiary"
          role="alert"
        >
          <span>Failed to load deposits.</span>
          {onRetry && (
            <SecondaryButton size="small" onClick={onRetry}>
              Retry
            </SecondaryButton>
          )}
        </div>
      </SecondaryCard>
    );
  }

  if (!activeCount || loading) {
    return (
      <SecondaryCard>
        <div className="flex">{title}</div>

        {loading && loadingContent}
      </SecondaryCard>
    );
  }

  return (
    <AccordionCard title={title} extra={extra} defaultOpen>
      {children || (
        <Tabs
          tabs={tabs}
          activeTabValue={activeTabValue}
          onTabClick={(tab) => setSelection(tab.value)}
        />
      )}
    </AccordionCard>
  );
}

function useDepositDetails(active, source, api) {
  const [details, setDetails] = useState({ source, result: api?.initData });
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(null);
  const result = details.source === source ? details.result : undefined;
  const loaded = Boolean(result);
  const failed = details.source === source && details.failed;

  useEffect(() => {
    if (pending.current?.source !== source) {
      pending.current = null;
    }
    if (!active || loaded || pending.current || !api?.fetchData) {
      return;
    }

    const request = { source };
    pending.current = request;
    setDetails({ source });

    function finish(response) {
      if (pending.current !== request) {
        return;
      }
      pending.current = null;
      setDetails({
        source,
        result: response?.result,
        failed: !response?.result,
      });
    }

    Promise.resolve()
      .then(() => api.fetchData())
      .then(finish, () => finish());
    // A new bound fetcher can still describe the same source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, source, loaded, attempt]);

  return { result, failed, retry: () => setAttempt((value) => value + 1) };
}

function TableTemplate({
  active,
  source,
  columns,
  api,
  formatter = (i) => i,
  tableHead,
}) {
  const [page, setPage] = useState(1);
  const { result, failed, retry } = useDepositDetails(active, source, api);
  const loading = !result && !failed;
  const wasActive = useRef(active);
  useEffect(() => {
    // Revisiting a tab retries only its unresolved details.
    if (active && !wasActive.current) {
      result?.items?.forEach((item) => item.retryDetail?.load());
    }
    wasActive.current = active;
  }, [active, result]);

  if (failed) {
    return (
      <div>
        {tableHead}
        <div
          className="mt-4 flex items-center gap-3 text14 text-textTertiary"
          role="alert"
        >
          Failed to load deposit details.
          <SecondaryButton size="small" onClick={retry}>
            Retry
          </SecondaryButton>
        </div>
      </div>
    );
  }

  const { pageSize } = recentProposalFetchParams;
  const items = result?.items ?? [];
  const lastPage = Math.max(1, Math.ceil(items.length / pageSize));
  if (result && page > lastPage) {
    setPage(lastPage);
  }

  const start = (page - 1) * pageSize;
  const visible = items.slice(start, start + pageSize);
  const rows = visible.map((item) => {
    const formattedItem = formatter(item);
    return columns.map((col) => col.cellRender?.(formattedItem, item, items));
  });

  return (
    <div>
      {tableHead}

      <DataList
        columns={columns}
        loading={loading}
        rows={rows}
        renderItem={(Row, index) => {
          const item = visible[index];
          const key = item.referendumIndex ?? item.proposalIndex ?? item.hash;
          return (
            <Row key={key ?? start + index} row={rows[index]} index={index} />
          );
        }}
        noDataText="No active proposals"
      />

      <Pagination
        page={page}
        pageSize={pageSize}
        total={items.length}
        onPageChange={(e, newPage) => {
          e.preventDefault();
          setPage(newPage);
        }}
      />
    </div>
  );
}
