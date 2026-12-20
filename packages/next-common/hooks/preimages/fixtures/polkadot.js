// Public PreimageFor entries from Polkadot Asset Hub. These are the original
// SCALE bytes, including the batch of 200 consecutive close_bounty calls.
import { Binary } from "polkadot-api";

export const spend = {
  hash: "0x0058ac733120b3dca0feb53cabc44a50f46261b991be1741cc10d4c24c50d61c",
  hex: "0x130503000100a10f000002043205011f0700205fa0120300010100e7bd17d0f36041950e1e999278d6759345457ba489a6f51abd77b5b9ba32b63000",
  method: "spend",
  amount: "80000000000",
};
export const spendLocal = {
  hash: "0x00e9ae4fc73b98f7487c48ecacbc4d995970d9a30bda9b8c2db542e75c097319",
  hex: "0x13030f001067b3acef0100c4e7d5a63d8e887932bb6dc505dd204005c3ecfb6de5f1f0d3ac0a308b2b2915",
  method: "spendLocal",
  amount: "545000000000000",
};
const batch = new Uint8Array(804);
batch.set([40, 4, 33, 3]);
for (let i = 0; i < 200; i++) {
  const id = (4871 + i) * 4 + 1;
  batch.set([65, 7, id & 255, id >> 8], 4 + i * 4);
}
export const forceBatch = {
  hash: "0x01ab4c36baef60a96982b735c869d8c95deb2b75fec6683acd97b33acdd9e6b6",
  hex: Binary.toHex(batch),
  method: "forceBatch",
};

// Keep just the types and variant indexes used by these calls (spec 2007002).
// The production metadata builders and SCALE decoder run offline against them.
function field(type, name) {
  return { type, name, docs: [] };
}
function variant(index, name, ...fields) {
  return { index, name, fields, docs: [] };
}
function type(tag, value, path = []) {
  return { path, def: { tag, value }, params: [], docs: [] };
}
function variants(name, ...values) {
  return type("variant", values, [name]);
}
function option(inner) {
  return {
    ...variants("Option", variant(0, "None"), variant(1, "Some", field(inner))),
    params: [{ name: "T", type: inner }],
  };
}
function metadata(call, types) {
  return {
    extrinsic: { call },
    pallets: [
      {
        name: "System",
        constants: [{ name: "SS58Prefix", type: 107, value: "0x0000" }],
      },
    ],
    lookup: Object.fromEntries(
      Object.entries({
        4: type("primitive", { tag: "u32" }),
        107: type("primitive", { tag: "u16" }),
        ...types,
      }).map(([id, entry]) => [id, { id: Number(id), ...entry }]),
    ),
  };
}

export const hub = metadata(285, {
  285: variants(
    "RuntimeCall",
    variant(40, "Utility", field(412)),
    variant(65, "Bounties", field(458)),
  ),
  412: variants("Call", variant(4, "force_batch", field(413, "calls"))),
  413: type("sequence", 285),
  458: variants("Call", variant(7, "close_bounty", field(110, "bounty_id"))),
  110: type("compact", 4),
});

export const relay = metadata(112, {
  112: variants("RuntimeCall", variant(19, "Treasury", field(171))),
  171: variants(
    "Call",
    variant(3, "spend_local", field(73, "amount"), field(132, "beneficiary")),
    variant(
      5,
      "spend",
      field(65, "asset_kind"),
      field(73, "amount"),
      field(105, "beneficiary"),
      field(52, "valid_from"),
    ),
  ),
  0: type("composite", [field(1)], ["sp_core", "crypto", "AccountId32"]),
  1: type("array", { len: 32, type: 2 }),
  2: type("primitive", { tag: "u8" }),
  6: type("primitive", { tag: "u128" }),
  52: option(4),
  65: variants(
    "VersionedLocatableAsset",
    variant(3, "V3", field(66, "location"), field(76, "asset_id")),
  ),
  66: type(
    "composite",
    [field(2, "parents"), field(67, "interior")],
    ["MultiLocation"],
  ),
  67: variants(
    "Junctions",
    variant(0, "Here"),
    variant(1, "X1", field(68)),
    variant(2, "X2", field(68), field(68)),
  ),
  68: variants(
    "Junction",
    variant(0, "Parachain", field(69)),
    variant(1, "AccountId32", field(70, "network"), field(1, "id")),
    variant(4, "PalletInstance", field(2)),
    variant(5, "GeneralIndex", field(73)),
  ),
  69: type("compact", 4),
  70: option(71),
  71: variants("NetworkId", variant(2, "Polkadot")),
  73: type("compact", 6),
  76: variants("AssetId", variant(0, "Concrete", field(66))),
  105: variants("VersionedLocation", variant(3, "V3", field(66))),
  132: variants("MultiAddress", variant(0, "Id", field(0))),
});
