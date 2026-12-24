import React, { useEffect, useState } from "react";
import Flex from "../../styled/flex";
import Loading from "../../loading";
import nextApi from "next-common/services/nextApi";
import { useChain } from "next-common/context/chain";
import DetailUnavailable from "../../detail/common/detailUnavailable";
import { loadPostList } from "./postListLoaders";

export default function List({ firstCategory, secondCategory, ...props }) {
  const listKey = `${firstCategory.id}/${secondCategory.id}`;
  return (
    <PagedList
      {...props}
      key={listKey}
      listKey={listKey}
      secondCategory={secondCategory}
    />
  );
}

function PagedList({ id, listKey, secondCategory, postListLoaders }) {
  const [page, setPage] = useState(1);
  const [view, setView] = useState({ loading: true });
  const chain = useChain();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setView({ loading: true });

    // Start the chunk download before waiting for the category's first page.
    Promise.all([
      loadPostList(listKey, postListLoaders),
      nextApi.fetch(
        `users/${id}/${secondCategory.apiPath}`,
        { page, pageSize: 10 },
        { signal },
      ),
    ])
      .then(([{ default: PostList }, { result }]) => {
        if (signal.aborted) return;
        if (!result) {
          setView({ error: true });
          return;
        }

        const { items, page, pageSize, total } = result;
        setView({
          PostList,
          items: items.map((item) => secondCategory.formatter(chain, item)),
          pagination: { page, pageSize, total },
        });
      })
      .catch((error) => {
        if (signal.aborted) return;
        setView({ error: true });
        console.error(error);
      });

    return () => controller.abort();
  }, [chain, id, listKey, page, secondCategory, postListLoaders]);

  const onPageChange = (event, target) => {
    event.preventDefault();
    setPage(target);
  };
  const { PostList, items, pagination } = view;

  return (
    <Flex
      style={{ marginTop: 28, flexBasis: "100%", justifyContent: "center" }}
    >
      {view.loading ? (
        <Loading size={16} />
      ) : view.error ? (
        <DetailUnavailable />
      ) : (
        <PostList
          title={secondCategory.categoryName}
          emptyLabel={secondCategory.categoryName}
          titleCount={pagination.total}
          link={`/${secondCategory.routePath}`}
          items={items}
          pagination={{ ...pagination, onPageChange }}
        />
      )}
    </Flex>
  );
}
