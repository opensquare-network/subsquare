export function parseNfts(entries) {
  const ids = new Set();
  for (const [key] of entries) {
    const id = key?.args?.[2]?.toString();
    if (id) ids.add(id);
  }
  return [...ids].map((instanceId) => ({ instanceId }));
}

function parseOptions(values, parse) {
  const items = [];
  values.forEach((option, index) => {
    if (!option || option.isNone) return;
    try {
      items.push(parse(option.unwrap(), index));
    } catch (error) {
      console.error("Error decoding Hydration position:", error);
    }
  });
  return items;
}

export function parseLiquidityPositions(positions, ids) {
  return parseOptions(positions, (position, index) => ({
    id: ids[index],
    amount: position.amount.toString(),
    shares: position.shares.toString(),
    price: position.price.map((value) => value.toString()),
    assetId: position.assetId.toString(),
  }));
}

export function parseDepositData(api, nfts, values, isXyk) {
  const type = isXyk ? "XykLMDeposit" : "OmnipoolLMDeposit";
  return parseOptions(values, (raw, index) => {
    const deposit = api.registry.createType(type, raw);
    return {
      id: nfts[index].instanceId,
      ammPoolId: deposit.ammPoolId.toString(),
      shares: deposit.shares.toString(),
    };
  });
}
