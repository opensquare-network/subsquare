import {
  CollectivesParaId,
  AssetHubParaId,
} from "next-common/components/paraChainTeleportPopup/teleportFromRelayChainToParaChain";
import {
  extractTransactCallBytesArr,
  isFromParaToRelayChain,
} from "./relayChainCall";
import {
  BridgeParaId,
  BulletinParaId,
  CoretimeParaId,
  PeopleParaId,
} from "./relayToParachainDecodeSupport";

export function isXcmPallet(call) {
  return call.section === "xcmPallet" && call.method === "send";
}

export function isPolkadotXcmPallet(call) {
  return call.section === "polkadotXcm" && call.method === "send";
}

export function isForceBatch(call) {
  return call.section === "utility" && call.method === "forceBatch";
}

export function isBatch(call) {
  return call.section === "utility" && call.method === "batch";
}

export function isBatchAll(call) {
  return call.section === "utility" && call.method === "batchAll";
}

export function isCall(call) {
  return call.call && call.Type?.call === "call";
}

export function isCollectivesCall(parachainId) {
  return parachainId?.toNumber() === CollectivesParaId;
}

export function isPolkadotAssetHubCall(parachainId) {
  return parachainId?.toNumber() === AssetHubParaId;
}

export function isPeopleCall(parachainId) {
  return parachainId?.toNumber() === PeopleParaId;
}

export function isCoretimeCall(parachainId) {
  return parachainId?.toNumber() === CoretimeParaId;
}

export function isBridgeCall(parachainId) {
  return parachainId?.toNumber() === BridgeParaId;
}

export function isBulletinCall(parachainId) {
  return parachainId?.toNumber() === BulletinParaId;
}

export function isSupportedParachainCall(parachainId) {
  return (
    isCollectivesCall(parachainId) ||
    isPolkadotAssetHubCall(parachainId) ||
    isPeopleCall(parachainId) ||
    isCoretimeCall(parachainId) ||
    isBridgeCall(parachainId) ||
    isBulletinCall(parachainId)
  );
}

export function isSupportedCallVersion(xcmLocation) {
  // todo: currently we only support xcm v5, v4 and v3, but we need to support more versions
  return xcmLocation?.isV5 || xcmLocation?.isV4 || xcmLocation?.isV3;
}

function getLocation(xcmLocation) {
  if (xcmLocation?.isV5) {
    return xcmLocation.asV5;
  } else if (xcmLocation?.isV4) {
    return xcmLocation.asV4;
  } else if (xcmLocation?.isV3) {
    return xcmLocation.asV3;
  }
  return null;
}

export function parseParachain(xcmLocation) {
  if (!isSupportedCallVersion(xcmLocation)) {
    return null;
  }
  const location = getLocation(xcmLocation);
  if (!location?.interior?.isX1) {
    return null;
  }
  if (xcmLocation.isV5 || xcmLocation.isV4) {
    return location.interior.asX1.find((item) => item.isParachain)?.asParachain;
  } else if (xcmLocation.isV3) {
    return location.interior.asX1.asParachain;
  }
  return null;
}

export function convertParachainCalls(xcmPallet) {
  const xcmLocation = xcmPallet?.args?.[0];
  const xcmMessage = xcmPallet.args[1];
  if (!xcmLocation || !xcmMessage) {
    return null;
  }
  const parachainId = parseParachain(xcmLocation);
  if (!parachainId) {
    return null;
  }
  return {
    parachainId,
    bytesArr: extractTransactCallBytesArr(xcmMessage),
  };
}

export function findAllSupportedParachainCalls(call) {
  const xcmPallets = findAllXcmPallets(call);
  const calls = xcmPallets
    .map((item) => convertParachainCalls(item))
    .filter(Boolean);
  return calls.filter((item) => isSupportedParachainCall(item.parachainId));
}

export function isWhitelistCallWithPreimage(call) {
  return (
    call?.section === "whitelist" &&
    call?.method === "dispatchWhitelistedCallWithPreimage"
  );
}

export function parseCrossChainDest(xcmLocation) {
  if (isFromParaToRelayChain(xcmLocation)) {
    return { kind: "relay" };
  }

  const parachainId = parseParachain(xcmLocation);
  if (parachainId) {
    return { kind: "parachain", paraId: parachainId };
  }

  return { kind: "unknown" };
}

// Collect every call of the proposal in execution order:
// - XCM sends to the relay chain or a parachain
// - calls executed on the local chain, e.g. a direct system.authorizeUpgrade
//   next to the XCM sends in the same batch
export function collectCrossChainCalls(call) {
  const items = [];

  function walk(node) {
    if (!node) {
      return;
    }

    if (isXcmPallet(node) || isPolkadotXcmPallet(node)) {
      const location = node.args?.[0];
      const message = node.args?.[1];
      const bytesArr = extractTransactCallBytesArr(message);
      if (bytesArr.length) {
        items.push({
          type: "xcm",
          dest: parseCrossChainDest(location),
          bytesArr,
        });
      }
      return;
    }

    if (isForceBatch(node) || isBatch(node) || isBatchAll(node)) {
      (node.args?.[0] || []).forEach(walk);
      return;
    }

    if (isWhitelistCallWithPreimage(node)) {
      walk(node.args?.[0]);
      return;
    }

    items.push({ type: "local", call: node });
  }

  walk(call);
  return items;
}

function findAllXcmPallets(call) {
  const results = [];

  if (isXcmPallet(call) || isPolkadotXcmPallet(call)) {
    results.push(call);
    return results;
  }

  if (isCall(call)) {
    call.call.forEach((item) => {
      results.push(...findAllXcmPallets(item));
    });
    return results;
  }

  if (isForceBatch(call) || isBatch(call) || isBatchAll(call)) {
    const batchCalls = call.args?.[0] || [];
    batchCalls.forEach((item) => {
      results.push(...findAllXcmPallets(item));
    });
    return results;
  }

  const args = call.args;
  if (args) {
    args.forEach((arg) => {
      results.push(...findAllXcmPallets(arg));
    });
  }

  return results;
}
