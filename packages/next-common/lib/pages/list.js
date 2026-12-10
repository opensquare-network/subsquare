import { listPageCategory } from "../../utils/consts/business/category";

const listPageTypeAliases = {
  "ambassador/tracks": listPageCategory.AMBASSADOR_REFERENDA,
};

export function getListPageType(url) {
  const path = url?.split("?")?.[0]?.replace(/^\//, "");
  if (!path) {
    return undefined;
  }

  for (const [routePrefix, listPageType] of Object.entries(
    listPageTypeAliases,
  )) {
    if (path.startsWith(routePrefix)) {
      return listPageType;
    }
  }

  return Object.values(listPageCategory).find((type) => path.startsWith(type));
}

function getTypeProperties(context) {
  const url = context.resolvedUrl;
  if (!url) {
    return null;
  }

  const listPageType = getListPageType(url);
  if (listPageType) {
    return {
      isList: true,
      listPageType,
    };
  }

  return {};
}

export default function getListPageProperties(context) {
  return getTypeProperties(context);
}
