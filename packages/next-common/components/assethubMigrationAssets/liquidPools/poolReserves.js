import { buildBalanceQuery, readReserveBalance } from "./utils";

async function readReserve(api, token, owner, signal) {
  const account = await buildBalanceQuery(api, token, owner, signal);
  return readReserveBalance(account, token.type);
}

export async function readPoolReserves(api, pool, signal) {
  const reserves = await Promise.all([
    readReserve(api, pool.token1, pool.owner, signal),
    readReserve(api, pool.token2, pool.owner, signal),
  ]);
  return { ...pool, reserves };
}
