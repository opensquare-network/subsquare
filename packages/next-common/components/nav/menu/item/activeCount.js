import { sumBy } from "lodash-es";

const getCountedItems = (menu) =>
  (menu?.items || []).filter((item) => !item.excludeToSumActives);

export function getLeafActiveCount(menu) {
  return menu?.activeCount ?? sumBy(getCountedItems(menu), "activeCount");
}

export function getGroupActiveCount(menu) {
  const countedItems = getCountedItems(menu);
  if (countedItems.length) {
    return sumBy(countedItems, "activeCount");
  }
  return menu?.activeCount;
}
