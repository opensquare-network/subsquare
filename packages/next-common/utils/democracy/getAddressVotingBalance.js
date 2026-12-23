export async function getAddressVotingBalance(api, address) {
  const account = await api?.query.system?.account(address);
  const jsonAccount = account?.toJSON();
  return jsonAccount?.data?.free;
}
