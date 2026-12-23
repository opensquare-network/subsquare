import findTrack from "next-common/utils/gov2/findTrack";
import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "next-common/components/listTitleBar";
import MaybeEmpty from "next-common/components/emptyList";
import businessCategory from "next-common/utils/consts/business/category";
import { ListWrapper } from "next-common/components/postList/styled";
import PostItem from "./postItem";

export default function AmbassadorReferendaPostList({
  titleCount = null,
  items,
  trackDetails,
  pagination,
  titleExtra,
  link,
}) {
  return (
    <ListWrapper>
      <ListTitleBar
        titleExtra={titleExtra}
        title="List"
        titleCount={titleCount}
        link={link}
      />
      <MaybeEmpty items={items} type={businessCategory.ambassadorReferenda}>
        {items.map((data, index) => (
          <PostItem
            key={index}
            data={data}
            trackDescription={findTrack(trackDetails, data.track)?.description}
          />
        ))}
      </MaybeEmpty>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
