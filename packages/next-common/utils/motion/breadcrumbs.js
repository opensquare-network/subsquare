import getMotionBreadcrumbName from "next-common/utils/collective/breadcrumbName";

export default function getMotionBreadcrumbs(config, post, pageId) {
  const { sectionLabel, listLabel, listPath } = config.breadcrumb;

  return [
    { content: sectionLabel },
    { content: listLabel, path: listPath },
    { content: getMotionBreadcrumbName(pageId, post) },
  ];
}
