import ReferendaPostList from "next-common/components/postList/referendaPostList";
import normalizeGov2ReferendaListItem from "next-common/utils/gov2/list/normalizeReferendaListItem";
import { usePageProps } from "next-common/context/page";
import { useCallback, useMemo, useReducer, useState } from "react";
import { useDispatch } from "react-redux";
import { useActiveReferendaIndexes } from "next-common/hooks/useOnChainActiveReferenda";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { incMyReferendaVotesTrigger } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { defaultPageSize } from "next-common/utils/constants";
import { getOpenGovReferendaPosts } from "next-common/utils/posts";
import useMyReferendaVotes from "next-common/hooks/referenda/useMyReferendaVotes";
import { UnVotedOnlyProvider, useUnVotedOnlyContext } from "./unVotedContext";
import ReferendaListFilter from "next-common/components/referenda/list/filter";
import NewProposalButton from "next-common/components/summary/newProposalButton";
import SortButton from "next-common/components/referenda/list/sortButton";

function useMyUnVotedReferendaPosts() {
  const active = useActiveReferendaIndexes();
  const votes = useMyReferendaVotes();
  const dispatch = useDispatch();
  const [attempt, retryPosts] = useReducer((id) => id + 1, 0);
  const { status, isTreasury, ongoing } = usePageProps();

  const load = useCallback(
    (signal) => {
      const voted = new Set(votes.myVotedReferenda);
      const indexes = active.value.filter((id) => !voted.has(id));
      return getOpenGovReferendaPosts(
        indexes,
        {
          status,
          is_treasury: isTreasury === "true",
          ongoing: ongoing === "true",
        },
        { signal, throwOnError: true },
      );
    },
    // A retry repeats only the failed post lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      active.value,
      votes.myVotedReferenda,
      status,
      isTreasury,
      ongoing,
      attempt,
    ],
  );
  const ready =
    !active.isLoading && !votes.isLoading && !active.failed && !votes.failed;
  const result = useAsyncQuery(ready ? load : null);
  const failed = active.failed || votes.failed || result?.failed;

  function retry() {
    if (active.failed) active.fetch();
    if (votes.failed) dispatch(incMyReferendaVotesTrigger());
    if (result?.failed) retryPosts();
  }

  return {
    posts: result?.value,
    isLoading: !failed && !result,
    retry: failed ? retry : null,
  };
}

function WithFilterPostList({
  posts,
  total,
  isUnVotedOnlyLoading,
  pagination,
}) {
  const { tracks, tracksDetail } = usePageProps();

  const items = useMemo(() => {
    return (posts || []).map((item) =>
      normalizeGov2ReferendaListItem(item, tracks),
    );
  }, [posts, tracks]);

  return (
    <ReferendaPostList
      trackDetails={tracksDetail}
      items={items}
      pagination={pagination}
      titleCount={isUnVotedOnlyLoading ? "Filtering un-voted..." : total}
      titleExtra={
        <div className="flex items-center gap-x-2">
          <SortButton />
          <ReferendaListFilter isUnVotedOnlyLoading={isUnVotedOnlyLoading} />
          <NewProposalButton />
        </div>
      }
    />
  );
}

export function UnVotedOnlyReferendaList() {
  const { posts, isLoading, retry } = useMyUnVotedReferendaPosts();
  const [page, setPage] = useState(1);
  const pageSize = defaultPageSize;
  const total = posts?.length ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (posts && page > lastPage) setPage(lastPage);

  const pagedItems = useMemo(
    () => posts?.slice((page - 1) * pageSize, page * pageSize),
    [page, pageSize, posts],
  );

  if (!posts) return <FullReferendaList isLoading={isLoading} retry={retry} />;

  return (
    <WithFilterPostList
      posts={pagedItems}
      total={total}
      isUnVotedOnlyLoading={false}
      pagination={{
        page,
        pageSize,
        total,
        buttonMode: true,
        onPageChange: (_, page) => setPage(Math.max(1, page)),
      }}
    />
  );
}

export function FullReferendaList({ isLoading = false, retry }) {
  const { posts } = usePageProps();

  return (
    <WithFilterPostList
      posts={posts.items}
      total={
        retry ? (
          <button type="button" className="text-theme500" onClick={retry}>
            Filtering failed. Retry
          </button>
        ) : (
          posts.total
        )
      }
      isUnVotedOnlyLoading={isLoading}
      pagination={{
        page: posts.page,
        pageSize: posts.pageSize,
        total: posts.total,
      }}
    />
  );
}

function ReferendaListImpl() {
  const { unVotedOnly } = useUnVotedOnlyContext();
  const address = useRealAddress();
  return unVotedOnly && address ? (
    <UnVotedOnlyReferendaList />
  ) : (
    <FullReferendaList />
  );
}

export function ReferendaList() {
  return (
    <UnVotedOnlyProvider>
      <ReferendaListImpl />
    </UnVotedOnlyProvider>
  );
}
