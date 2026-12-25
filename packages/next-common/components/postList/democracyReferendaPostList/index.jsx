import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "next-common/components/listTitleBar";
import MaybeEmpty from "next-common/components/emptyList";
import { ListWrapper } from "next-common/components/postList/styled";
import PostItem from "./postItem";

export default function DemocracyReferendaPostList({
  title = "List",
  titleCount = null,
  items,
  voteMarks,
  pagination,
  link,
}) {
  return (
    <ListWrapper>
      <ListTitleBar title={title} titleCount={titleCount} link={link} />
      <MaybeEmpty items={items} type="Democracy Referenda">
        {items.map((data, index) => (
          <PostItem
            key={index}
            data={data}
            voteMark={voteMarks?.get(data.referendumIndex)}
          />
        ))}
      </MaybeEmpty>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
