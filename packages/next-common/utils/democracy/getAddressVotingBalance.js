import { isKintsugiChain } from "../chain";

async function getSystemAccountBalance(api, address) {
  const account = await api?.query.system?.account(address);
  const jsonAccount = account?.toJSON();
  return jsonAccount?.data?.free;
}

export async function getAddressVotingBalance(chain, api, address) {
  if (isKintsugiChain(chain)) {
    const { getAddressVotingBalance: getKintsugiAddressVotingBalance } =
      await import("./kintsugi/escrow/votingBalance");
    return await getKintsugiAddressVotingBalance(api, address);
  }
  return await getSystemAccountBalance(api, address);
}
