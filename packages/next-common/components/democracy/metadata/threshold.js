import { votingThreshold } from "../../../utils/consts/referendum";
import ExternalLink from "next-common/components/externalLink";

export default function Threshold({ threshold = "" }) {
  const lowercase = threshold.toLowerCase();
  let link;
  if (votingThreshold.SimpleMajority === lowercase) {
    link =
      "https://wiki.polkadot.network/docs/learn-governance#simple-majority";
  } else if (votingThreshold.SuperMajorityAgainst === lowercase) {
    link =
      "https://wiki.polkadot.network/docs/learn-governance#super-majority-against";
  } else if (votingThreshold.SuperMajorityApprove === lowercase) {
    link =
      "https://wiki.polkadot.network/docs/learn-governance#super-majority-approve";
  }

  return (
    <span className="text14Medium">
      {link ? <ExternalLink href={link}>{threshold}</ExternalLink> : threshold}
    </span>
  );
}
