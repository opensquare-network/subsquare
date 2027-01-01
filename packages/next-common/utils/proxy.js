import { normalizeProxyType, proxyTypeLabel } from "./proxyType";
import { isSameAddress } from "./isSameAddress";
import chains from "next-common/utils/consts/chains";

export async function checkProxy(api, delegator, toCheckDelegate) {
  const data = await api.query.proxy.proxies(delegator);
  const [proxies] = data.toJSON() || [];
  const chain = process.env.NEXT_PUBLIC_CHAIN;

  const collectives = chain === chains.collectives;
  const proxyTypes = (proxies || [])
    .filter(
      ({ delegate, delay }) =>
        isSameAddress(delegate, toCheckDelegate) &&
        (!collectives || delay === 0),
    )
    .map(({ proxyType }) => normalizeProxyType(proxyType))
    .filter(Boolean);

  const types = ["Any", "NonTransfer", "Governance"];
  if (collectives || chain === chains.westendCollectives) {
    types.push("Alliance", "Fellowship");
  }

  const success = proxyTypes.some(
    (item) => types.includes(item) || (collectives && item?.Track != null),
  );

  return {
    proxyTypes: proxyTypes.map(proxyTypeLabel),
    success,
  };
}
