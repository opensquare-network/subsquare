import dynamic from "next/dynamic";

const EncointerIcon = dynamic(() =>
  import("next-common/components/icons/encointer"),
);

export default {
  name: "Encointer",
  avatar: EncointerIcon,
  darkAvatar: EncointerIcon,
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
