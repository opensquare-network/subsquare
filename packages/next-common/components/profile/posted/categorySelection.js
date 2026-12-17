export function getPostedRoute({ asPath, queryParams, ssrRoute = "" } = {}) {
  if (typeof asPath === "string" && asPath) {
    const path = asPath.split(/[?#]/)[0];
    const marker = "/posted/";
    const markerIndex = path.indexOf(marker);
    if (markerIndex >= 0) {
      return path.slice(markerIndex + marker.length);
    }
    if (path.endsWith("/posted")) {
      return "";
    }
  }

  if (Array.isArray(queryParams) && queryParams.length > 1) {
    const segments = queryParams.slice(1);
    return segments[0] === "posted"
      ? segments.slice(1).join("/")
      : segments.join("/");
  }

  return (ssrRoute || "").replace(/^posted\/?/, "");
}

export function getPostedPathname(id, secondCategory) {
  return `/user/${id}/posted/${secondCategory.routePath}`;
}

export function getCategoryByRoute(route, categories = []) {
  if (!route) {
    return null;
  }

  for (const firstCategory of categories) {
    for (const secondCategory of firstCategory.children || []) {
      if (secondCategory.routePath === route) {
        return [firstCategory, secondCategory];
      }
    }
  }

  return null;
}

export function getFirstAvailableCategory(categories = []) {
  const firstCategory = categories[0];
  const secondCategory = firstCategory?.children?.[0];
  if (!firstCategory || !secondCategory) {
    return null;
  }
  return [firstCategory, secondCategory];
}

export function getFirstCategoryCount(firstCategory, overview = {}) {
  const categoryOverview = overview?.[firstCategory];
  if (!categoryOverview) {
    return 0;
  }
  if (Number.isInteger(categoryOverview)) {
    return categoryOverview;
  }
  return Object.values(categoryOverview).reduce(
    (total, count) => total + (count || 0),
    0,
  );
}

export function getSecondCategoryCount(
  firstCategory,
  secondCategory,
  overview = {},
) {
  const categoryOverview = overview?.[firstCategory];
  if (!categoryOverview) {
    return 0;
  }
  if (Number.isInteger(categoryOverview)) {
    return categoryOverview;
  }
  return categoryOverview[secondCategory] ?? 0;
}

export function getCategoryCount(firstCategory, secondCategory, overview = {}) {
  if (!firstCategory || !secondCategory) {
    return 0;
  }
  if (secondCategory.getCount) {
    return secondCategory.getCount(overview) ?? 0;
  }
  return getSecondCategoryCount(firstCategory.id, secondCategory.id, overview);
}

export function findFirstNonEmptyCategory(categories = [], overview = {}) {
  for (const firstCategory of categories) {
    for (const secondCategory of firstCategory.children || []) {
      if (getCategoryCount(firstCategory, secondCategory, overview) > 0) {
        return [firstCategory, secondCategory];
      }
    }
  }
  return null;
}

export function resolvePostedCategory({
  postedRoute,
  categories = [],
  overview = {},
}) {
  const matched = getCategoryByRoute(postedRoute, categories);
  if (matched) {
    return matched;
  }
  if (!postedRoute) {
    return (
      findFirstNonEmptyCategory(categories, overview) ??
      getFirstAvailableCategory(categories)
    );
  }
  return getFirstAvailableCategory(categories);
}
