import {
  applicationConfig,
  getApplicationId,
} from "next-common/utils/fellowship/application/detailConfig";

export default function normalizeFellowshipApplicationListItem(item) {
  const id = getApplicationId(item);
  return {
    ...item,
    time: item.lastActivityAt,
    detailLink: id ? `${applicationConfig.listPath}/${id}` : null,
  };
}
