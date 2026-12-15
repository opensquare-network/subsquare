import { getPostLastActivityAt } from "../postUpdatedTime";
import getPostTitleText from "../../post/getPostTitleText";
import { tipBaseUrl } from "../../postBaseUrl";
import { getTipStateLabel } from "../../treasury/tip/state";
import { getTipDetailId } from "../../treasury/tip/id";

export function getTipState(state) {
  const label = getTipStateLabel(state);
  return label === "Tipping" && state?.tipsCount != null
    ? `Tipping (${state.tipsCount})`
    : label;
}

export default function normalizeTipListItem(chain, item) {
  const status = getTipState(item.state);
  const id = getTipDetailId(item);
  return {
    ...item,
    title: getPostTitleText(item.title) || "--",
    address: item.finder,
    status,
    time: getPostLastActivityAt(item),
    detailLink: id ? `${tipBaseUrl}/${id}` : tipBaseUrl,
    value: status === "Retracted" ? null : item?.onchainData?.medianValue,
  };
}
