import PolkassemblyDetailPage from "next-common/components/polkassembly/detailPage";
import { getPolkassemblyServerSideProps } from "next-common/services/serverSide/polkassembly";

export default PolkassemblyDetailPage;
export const getServerSideProps = getPolkassemblyServerSideProps;
