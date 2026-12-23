import findTrack from "next-common/utils/gov2/findTrack";
import React from "react";
import { ListWrapper } from "next-common/components/postList/styled";
import MaybeEmpty from "next-common/components/emptyList";
import ListTitleBar from "next-common/components/listTitleBar";
import Pagination from "next-common/components/pagination/index.js";
import businessCategory from "next-common/utils/consts/business/category";
import PostItem from "./postItem";

export default function ReferendaPostList({
  title = "List",
  items,
  trackDetails,
  pagination,
  titleCount,
  titleExtra,
  link,
}) {
  return (
    <ListWrapper>
      <ListTitleBar
        title={title}
        link={link}
        titleCount={titleCount}
        titleExtra={titleExtra}
      />
      <MaybeEmpty items={items} type={businessCategory.openGovReferenda}>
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
