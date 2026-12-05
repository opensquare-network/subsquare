import dynamic from "next/dynamic";

const ParachainIconDefault = dynamic(() =>
  import("@osn/icons/subsquare/ParachainIconDefault"),
);

export default {
  name: "Encointer",
  avatar: ParachainIconDefault,
  darkAvatar: ParachainIconDefault,
  endpoints: [
    {
      name: "Encointer",
      url: "wss://kusama.api.encointer.org",
    },
    {
      name: "Dwellir",
      url: "wss://encointer-kusama-rpc.n.dwellir.com",
    },
    {
      name: "IBP",
      url: "wss://sys.ibp.network/encointer-kusama",
    },
    {
      name: "Dotters",
      url: "wss://encointer-kusama.dotters.network",
    },
    {
      name: "LuckyFriday",
      url: "wss://rpc-encointer-kusama.luckyfriday.io",
    },
  ],
};
