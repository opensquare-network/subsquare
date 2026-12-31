import {
  convertPapiDepositTuple,
  toPreimageLength,
} from "next-common/utils/preimage/common";
import getPreimageEntries from "next-common/hooks/preimages/papi/getEntries";
import selectDeposits from "../selectDeposits";

function readDeposit({ value: status }, method) {
  const { type, value } = status;
  const requested = type === "Requested";
  let tuple = value?.deposit;
  let len = value?.len;

  if (method === "requestStatusFor") {
    if (!requested && type !== "Unrequested") return;
    tuple = requested ? value.maybeTicket ?? value.maybe_ticket : value.ticket;
    if (requested) len = value.maybeLen ?? value.maybe_len;
  }

  const deposit = convertPapiDepositTuple(tuple);
  if (!deposit) return;

  return { requested, depositor: deposit.who, amount: deposit.amount, len };
}

function formatDeposit({ keyArgs }, { amount, len }) {
  const key = keyArgs?.[0];
  return {
    hash: key?.asHex?.() ?? key?.toString(),
    len: toPreimageLength(len)?.toNumber() ?? null,
    deposit: amount.toString(),
  };
}

export default async function queryAddressPreimageDepositsPapi(papi, address) {
  if (!address) return [];
  const [legacy, modern] = await Promise.all([
    getPreimageEntries(papi, "StatusFor"),
    getPreimageEntries(papi, "RequestStatusFor"),
  ]);

  return selectDeposits(address, legacy, modern, readDeposit, formatDeposit);
}
