import Breadcrumb from "next-common/components/_Breadcrumb";
import BreadcrumbWrapper, {
  BreadcrumbHideOnMobileText,
} from "next-common/components/detail/common/BreadcrumbWrapper";
import { usePost } from "next-common/context/post";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import { useTrack } from "next-common/context/post/gov2/track";

function renderBreadcrumbItem(item) {
  if (!item.itemLabel) {
    return item;
  }

  const ItemLabel = item.hideItemLabelOnMobile
    ? BreadcrumbHideOnMobileText
    : "span";
  return {
    ...item,
    content: (
      <>
        <ItemLabel>{item.itemLabel}</ItemLabel> {item.content}
      </>
    ),
  };
}

function ReferendumBreadcrumbItems({ track }) {
  const items = useBreadcrumbs({ track }).map(renderBreadcrumbItem);

  return (
    <BreadcrumbWrapper>
      <Breadcrumb items={items} />
    </BreadcrumbWrapper>
  );
}

function BreadcrumbWithTrack() {
  const track = useTrack();
  return <ReferendumBreadcrumbItems track={track} />;
}

export default function ReferendumDetailBreadcrumb() {
  const post = usePost();
  return post ? <BreadcrumbWithTrack /> : <ReferendumBreadcrumbItems />;
}
