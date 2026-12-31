import selectDeposits from "./selectDeposits";

function readDeposit([, raw], method) {
  if (!raw.isSome) return;
  const status = raw.unwrap();
  const requested = status.isRequested;
  if (!requested && !status.isUnrequested) return;

  const value = requested ? status.asRequested : status.asUnrequested;
  const modern = method === "requestStatusFor";
  let tuple = value.deposit;
  let len = value.len;
  if (modern) {
    tuple = requested ? value.maybeTicket : value.ticket;
    if (requested) len = value.maybeLen;
  }

  if (requested) {
    if (!tuple.isSome) return;
    tuple = tuple.unwrap();
    len = len.isSome ? len.unwrap() : null;
  }

  return { requested, depositor: tuple[0].toString(), amount: tuple[1], len };
}

function formatDeposit([key], { amount, len }, method) {
  return {
    hash: key.args[0].toString(),
    len: len?.toNumber() ?? null,
    deposit: method === "statusFor" ? amount.toString() : amount.toJSON(),
  };
}

export default async function queryAddressPreimageDeposits(api, address) {
  if (!address) return [];
  const preimage = api?.query.preimage;
  const [legacy, modern] = await Promise.all([
    preimage?.statusFor?.entries(),
    preimage?.requestStatusFor?.entries(),
  ]);

  return selectDeposits(address, legacy, modern, readDeposit, formatDeposit);
}
