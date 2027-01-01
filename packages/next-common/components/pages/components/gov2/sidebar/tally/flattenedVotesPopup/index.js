import { useEffect, useState, memo, useMemo } from "react";
import BaseVotesPopup from "next-common/components/popup/baseVotesPopup";
import VotesTab, { tabs } from "./tab";
import PopupListWrapper from "next-common/components/styled/popupListWrapper";
import { useChainSettings } from "next-common/context/chain";
import { toPrecision } from "next-common/utils";
import CapitalListItem from "next-common/components/dataList/capitalListItem";
import Annotation from "next-common/components/democracy/flattenedVotesPopup/annotation";
import SearchBar from "next-common/components/voteSearch/searchBar";
import SearchBtn from "next-common/components/voteSearch/searchBtn";
import useSearchVotes from "next-common/hooks/useSearchVotes";
import filterTabs from "../common/filterTabs";
import voteTabs from "../common/voteTabs";
import AddressUser from "next-common/components/user/addressUser";
import { isEqual } from "lodash-es";
import usePopupItemHeight from "next-common/components/democracy/democracyCallsVotesPopup/usePopupItemHeight";
import VirtualList from "next-common/components/dataList/virtualList";
import DelayLoaderContent from "next-common/components/delayLoaderContent";
import VoteBarCell, { useMaxTotalVotes } from "../common/voteBarCell";

export default function VotesPopup({
  setShowVoteList,
  allAye,
  allNay,
  allAbstain,
  isLoadingVotes,
}) {
  const [tabIndex, setTabIndex] = useState(tabs[0].tabId);
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const filteredAye = useSearchVotes(search, allAye);
  const filteredNay = useSearchVotes(search, allNay);
  const filteredAbstain = useSearchVotes(search, allAbstain);

  const allVotes = useMemo(() => {
    if (tabIndex === voteTabs.Aye) {
      return allAye;
    } else if (tabIndex === voteTabs.Nay) {
      return allNay;
    } else {
      return allAbstain;
    }
  }, [tabIndex, allAye, allNay, allAbstain]);

  const maxTotalVotes = useMaxTotalVotes(allVotes, "votes");

  useEffect(() => {
    const tabs = filterTabs(filteredAye, filteredNay, filteredAbstain);
    if (!search || tabs.length <= 0 || tabs.includes(tabIndex)) {
      return;
    }

    setTabIndex(tabs[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const [cachedVotes, setCachedVotes] = useState([]);
  const [cachedVotesLoading, setCachedVotesLoading] = useState(true);
  const [cachedTabIndex, setCachedTabIndex] = useState(tabs[0].tabId);

  const votes = useMemo(() => {
    if (tabIndex === voteTabs.Aye) {
      return filteredAye;
    } else if (tabIndex === voteTabs.Nay) {
      return filteredNay;
    } else {
      return filteredAbstain;
    }
  }, [tabIndex, filteredAye, filteredNay, filteredAbstain]);

  useEffect(() => {
    if (isEqual(cachedVotes, votes) && isEqual(cachedTabIndex, tabIndex)) {
      setCachedVotesLoading(false);
      return;
    }
    setCachedVotesLoading(true);

    setCachedTabIndex(tabIndex);
    setCachedVotes(votes);

    const timeoutId = setTimeout(() => {
      setCachedVotesLoading(false);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [votes, cachedVotes, isLoadingVotes, tabIndex, cachedTabIndex]);

  const searchBtn = (
    <SearchBtn
      showSearch={showSearch}
      setShowSearch={setShowSearch}
      setSearch={setSearch}
    />
  );

  return (
    <BaseVotesPopup
      title="Flattened View"
      onClose={() => setShowVoteList(false)}
      extra={searchBtn}
    >
      {showSearch && <SearchBar setSearch={setSearch} autoFocus />}
      <VotesTab
        tabIndex={tabIndex}
        setTabIndex={setTabIndex}
        ayesCount={filteredAye?.length || 0}
        naysCount={filteredNay?.length || 0}
        abstainsCount={filteredAbstain?.length || 0}
      />
      <VotesList
        searching={!!search}
        items={cachedVotes}
        loading={cachedVotesLoading}
        tab={tabIndex}
        maxTotalVotes={maxTotalVotes}
      />
    </BaseVotesPopup>
  );
}

function CachedVotesList({
  searching,
  items = [],
  loading,
  tab,
  maxTotalVotes,
}) {
  const chainSettings = useChainSettings();
  const itemHeight = usePopupItemHeight();

  const columns = [
    {
      name: "ACCOUNT",
    },
    {
      name: "CAPITAL",
      className: "w-[188px] text-right",
    },
    {
      name: "VOTES",
      className: "w-[170px] text-right",
    },
  ];

  const rows = items?.map((item) => {
    const capital = item.balance;
    const votes = item.votes;

    return [
      <DelayLoaderContent key={item.account}>
        <AddressUser
          add={item.account}
          noTooltip
          maxWidth={276}
          link="/votes"
        />
      </DelayLoaderContent>,
      <CapitalListItem
        key="capital"
        item={item}
        capital={toPrecision(capital, chainSettings.decimals)}
        tab={tab}
      />,
      <VoteBarCell
        votes={votes}
        maxTotalVotes={maxTotalVotes}
        voteType={tab}
        key={item?.account}
      />,
    ];
  });

  return (
    <>
      <PopupListWrapper>
        <VirtualList
          noDataText={searching ? "No results found" : "No votes yet"}
          columns={columns}
          rows={rows}
          loading={loading}
          scrollToFirstRowOnChange
          itemHeight={itemHeight}
          listHeight={395}
          overscanCount={3}
        />
      </PopupListWrapper>

      {!loading && <Annotation isOpenGov />}
    </>
  );
}

const VotesList = memo(CachedVotesList);
