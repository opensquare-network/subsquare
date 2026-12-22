import ReceivedProxyList from "next-common/components/profile/proxy/common/receivedProxyList";
import { useReceivedProxiesContext } from "./context/received";

export default function ReceivedProxies() {
  const list = useReceivedProxiesContext();
  return <ReceivedProxyList {...list} />;
}
