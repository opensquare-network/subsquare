export function parseNfts(entries) {
  const ids = new Set();
  for (const [key] of entries) {
    const id = key?.args?.[2]?.toString();
    if (!id) throw new Error("Missing Hydration NFT instance ID");
    ids.add(id);
  }
  return [...ids].map((instanceId) => ({ instanceId }));
}

function parseOptions(values, expected, parse) {
  if (values?.length !== expected) {
    throw new Error("Incomplete Hydration position response");
  }
  const items = [];
  for (const [index, option] of values.entries()) {
    if (option == null) throw new Error("Missing Hydration position option");
    if (option.isNone || option.isSome === false) continue;
    items.push(parse(option, index));
  }
  return items;
}

export function parseMappedIds(values, expected) {
  return parseOptions(values, expected, (option) => {
    const id = option.isSome || option.unwrap ? option.unwrap() : option;
    return id.toString();
  });
}

export function parseLiquidityPositions(positions, ids) {
  return parseOptions(positions, ids.length, (option, index) => {
    const position = option.unwrap();
    return {
      id: ids[index],
      amount: position.amount.toString(),
      shares: position.shares.toString(),
      price: position.price.map((value) => value.toString()),
      assetId: position.assetId.toString(),
    };
  });
}

export function parseDepositData(api, nfts, values, isXyk) {
  const type = isXyk ? "XykLMDeposit" : "OmnipoolLMDeposit";
  return parseOptions(values, nfts.length, (option, index) => {
    const deposit = api.registry.createType(type, option.unwrap());
    return {
      id: nfts[index].instanceId,
      ammPoolId: deposit.ammPoolId.toString(),
      shares: deposit.shares.toString(),
    };
  });
}
