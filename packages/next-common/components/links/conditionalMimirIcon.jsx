import { useChain } from "../../context/chain";
import { usePathname } from "next/navigation";
import useMultisigAddressFromGraphql from "next-common/hooks/multisig/useMultisigAddressFromGraphql";
import { LinkMimir } from "@osn/icons/subsquare";
import IconLink from "./iconLink";

export default function ConditionalMimirIcon({ address }) {
  const chain = useChain();
  const pathname = usePathname();
  const profileAddress = pathname?.startsWith("/user/") ? address : null;
  const { result } = useMultisigAddressFromGraphql(profileAddress);

  if (!result) {
    return null;
  }

  const href = `https://app.mimir.global/?address=${address}&network=${chain}`;

  return <IconLink icon={<LinkMimir className="w-5 h-5" />} href={href} />;
}
