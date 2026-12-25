export function getReferendaDelegatesQuery(query, sort) {
  const nextQuery = { ...query };
  delete nextQuery.page;
  delete nextQuery.sort;

  if (sort) {
    nextQuery.sort = sort;
  }

  return nextQuery;
}
