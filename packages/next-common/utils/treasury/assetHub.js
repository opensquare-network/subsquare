import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";

export const StatemintAssets = [
  {
    type: "asset",
    id: 1984,
    symbol: "USDT",
    decimals: SYMBOL_DECIMALS.USDT,
  },
  {
    type: "asset",
    id: 1337,
    symbol: "USDC",
    decimals: SYMBOL_DECIMALS.USDC,
  },
  {
    type: "foreignAsset",
    id: 222,
    symbol: "HOLLAR",
    decimals: SYMBOL_DECIMALS.HOLLAR,
    multiLocation: {
      parents: 1,
      interior: {
        X2: [{ Parachain: 2034 }, { GeneralIndex: 222 }],
      },
    },
  },
];

export const getAssetBySymbol = (symbol) =>
  StatemintAssets.find((asset) => asset.symbol === symbol);

export const StatemintTreasuryAccount =
  "14xmwinmCEz6oRrFdczHKqHgWNMiCysE2KrA4jXXAAM1Eogk";

export const StatemintFellowShipTreasuryAccount =
  "16VcQSRcMFy6ZHVjBvosKmo7FKqTb8ZATChDYo8ibutzLnos";

export const KusamaAssetHubAccount =
  "HWZmQq6zMMk7TxixHfseFT2ewicT6UofPa68VCn3gkXrdJF";
