import styled from "styled-components";
import DefaultPostItem from "./defaultPostItem";
import Pagination from "next-common/components/pagination/index.js";
import MaybeEmpty from "next-common/components/emptyList";
import ListTitleBar from "../listTitleBar";

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  flex-grow: 1;

  > :not(:first-child) {
    margin-top: 16px;
  }
`;

export default function PostList({
  title = "List",
  titleCount = null,
  titleExtra = null,
  emptyLabel,
  emptyMessage = "No posts yet",
  link,
  items,
  pagination,
  topRightCorner = null,
  summary,
  PostItemComponent = DefaultPostItem,
}) {
  return (
    <Wrapper>
      <ListTitleBar
        title={title ?? emptyLabel}
        titleCount={titleCount}
        titleExtra={titleExtra ?? topRightCorner}
        link={link}
      />

      {summary}

      <MaybeEmpty items={items} message={emptyMessage}>
        {items.map((item, index) => (
          <PostItemComponent key={item.id ?? item.index ?? index} data={item} />
        ))}
      </MaybeEmpty>

      {pagination && <Pagination {...pagination} />}
    </Wrapper>
  );
}
