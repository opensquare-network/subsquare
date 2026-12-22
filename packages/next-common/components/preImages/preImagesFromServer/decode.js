import { Binary } from "polkadot-api";
import { preimageLengthWarning } from "next-common/utils/preimage/lengthWarning";
import { getTextPreimage } from "./textPreimage";

export function addLengthWarning(item, proposal, callLength) {
  const storeLength = item.requested?.maybeLen || item.unrequested?.len;
  const proposalWarning = preimageLengthWarning(callLength, storeLength);

  return {
    ...item,
    proposal: proposalWarning ? null : proposal,
    proposalWarning,
  };
}

export function addDecodeError(item, proposalError) {
  return {
    ...item,
    proposalError,
  };
}

export function addNoPreimageBytes(item) {
  return {
    ...item,
    proposal: null,
    proposalError: null,
    proposalLength: 0,
    proposalWarning: "No preimage bytes found",
  };
}

export async function decodeWithPapi(item, decode) {
  if (!item.hex) {
    return addNoPreimageBytes(item);
  }

  const callBytes = Binary.fromHex(item.hex);

  try {
    const decoded = await decode(callBytes);
    if (decoded)
      return addLengthWarning(item, decoded.proposal, decoded.callData.length);
  } catch {
    // A preimage can also be a plain text note.
  }

  const textPreimage = getTextPreimage(callBytes);
  if (textPreimage !== null) {
    return {
      ...item,
      textPreimage,
    };
  }

  return addDecodeError(
    item,
    "Unable to decode preimage bytes into a valid Call",
  );
}
