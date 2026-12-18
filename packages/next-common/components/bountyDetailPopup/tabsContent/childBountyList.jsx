import React from "react";
import DataList from "next-common/components/dataList";
import Pagination from "next-common/components/pagination";
import { cn } from "next-common/utils";
import ListPostTitle from "next-common/components/postList/postTitle";
import { toTreasuryChildBountyListItem } from "next-common/utils/viewfuncs";
import Tag from "next-common/components/tags/state/tag";
import businessCategory from "next-common/utils/consts/business/category";
import { PostItemAmount } from "next-common/components/postList/common";

function ChildBountyList({ items = [], loading, pagination, className = "" }) {
  const columns = [
    {
      name: "Title",
      style: { minWidth: "50%", textAlign: "left" },
    },
    {
      name: "Value",
      style: { width: "25%", textAlign: "right" },
    },
    {
      name: "Status",
      style: { width: "25%", textAlign: "right" },
    },
  ];

  const rows = items.map((item, index) => {
    const formatItem = toTreasuryChildBountyListItem(item);
    return [
      <ListPostTitle
        className="text14Medium"
        key={index + "title"}
        data={formatItem}
        href={formatItem.detailLink}
      />,
      <div key={index + "value"} className="flex justify-end">
        <PostItemAmount
          amount={formatItem.value}
          blockHeight={formatItem.indexer?.blockHeight}
        />
      </div>,
      <Tag
        key={index + "status"}
        state={formatItem.state}
        category={businessCategory.treasuryChildBounties}
      />,
    ];
  });

  return (
    <div className={cn(className)}>
      <DataList
        contentClassName="!max-h-max"
        columns={columns}
        rows={rows}
        loading={loading}
        noDataText="No child bounties"
      />
      <Pagination {...pagination} buttonMode />
    </div>
  );
}

export default React.memo(ChildBountyList);
