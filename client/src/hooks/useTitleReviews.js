import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth.js';
import {deleteMyReview,getMyReview,getTitleReviews,saveMyReview,setHelpfulVote} from '../services/reviewApi.js';

const EMPTY_LIST = {
  key: null,
  items: [],
  page: 0,
  totalPages: 0,
  totalResults: 0,
  stats: null,
  failed: false,
  loadingMore: false,
  moreFailed: false,
};

function mergeById(current, incoming) {
  const seen = new Set(current.map((review) => review.id));
  return [...current, ...incoming.filter((review) => !seen.has(review.id))];
}

export function useTitleReviews(type, id, sort = 'recent') {
  const { status: authStatus, user } = useAuth();
  const viewer = authStatus === 'loading' ? null : authStatus === 'authenticated' ? String(user.id) : 'anon';

  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState(EMPTY_LIST);
  const [mine, setMine] = useState({ key: null, review: null, failed: false });
  const voteVersions = useRef(new Map());

  const listKey = `${type}:${id}:${sort}:${viewer}:${attempt}`;
  const mineKey = `${type}:${id}:${viewer}:${attempt}`;

  useEffect(() => {
    if (viewer === null) return undefined;
    let active = true;

    getTitleReviews(type, id, { sort, page: 1 })
      .then((data) => {
        if (!active) return;
        setList({
          ...EMPTY_LIST,
          key: listKey,
          items: data.results,
          page: data.page,
          totalPages: data.totalPages,
          totalResults: data.totalResults,
          stats: data.stats,
        });
      })
      .catch(() => {
        if (active) setList({ ...EMPTY_LIST, key: listKey, failed: true });
      });

    return () => {
      active = false;
    };
  }, [listKey, type, id, sort, viewer]);

  useEffect(() => {
    if (viewer === null || viewer === 'anon') return undefined;
    let active = true;

    getMyReview(type, id)
      .then((review) => {
        if (active) setMine({ key: mineKey, review, failed: false });
      })
      .catch(() => {
        if (active) setMine({ key: mineKey, review: null, failed: true });
      });

    return () => {
      active = false;
    };
  }, [mineKey, type, id, viewer]);

  const listReady = list.key === listKey;
  const status = !listReady ? 'loading' : list.failed ? 'error' : 'ready';

  let mineStatus = 'loading';
  if (viewer === 'anon') mineStatus = 'none';
  else if (mine.key === mineKey) mineStatus = mine.failed ? 'error' : 'ready';

  const loadMore = useCallback(() => {
    if (list.key !== listKey || list.failed || list.loadingMore || list.page >= list.totalPages) return;

    setList((current) => ({ ...current, loadingMore: true, moreFailed: false }));

    getTitleReviews(type, id, { sort, page: list.page + 1 })
      .then((data) => {
        setList((current) =>
          current.key !== listKey
            ? current
            : {
                ...current,
                items: mergeById(current.items, data.results),
                page: data.page,
                totalPages: data.totalPages,
                totalResults: data.totalResults,
                loadingMore: false,
              }
        );
      })
      .catch(() => {
        setList((current) =>
          current.key !== listKey ? current : { ...current, loadingMore: false, moreFailed: true }
        );
      });
  }, [list, listKey, type, id, sort]);

  const refreshStats = useCallback(() => {
    getTitleReviews(type, id, { sort, page: 1 })
      .then((data) => {
        setList((current) => (current.key === listKey ? { ...current, stats: data.stats } : current));
      })
      .catch(() => {});
  }, [type, id, sort, listKey]);

  const save = useCallback(
    async (values) => {
      const data = await saveMyReview(type, id, values);
      setMine({ key: mineKey, review: data.review, failed: false });
      refreshStats();
      return data;
    },
    [type, id, mineKey, refreshStats]
  );

  const remove = useCallback(async () => {
    await deleteMyReview(type, id);
    setMine({ key: mineKey, review: null, failed: false });
    refreshStats();
  }, [type, id, mineKey, refreshStats]);

  const vote = useCallback(
    async (reviewId, helpful) => {
      const version = (voteVersions.current.get(reviewId) ?? 0) + 1;
      voteVersions.current.set(reviewId, version);

      let previous = null;
      setList((current) => ({
        ...current,
        items: current.items.map((review) => {
          if (review.id !== reviewId || review.votedHelpful === helpful) return review;
          previous = review;
          return {
            ...review,
            votedHelpful: helpful,
            helpfulCount: review.helpfulCount + (helpful ? 1 : -1),
          };
        }),
      }));

      try {
        const result = await setHelpfulVote(reviewId, helpful);
        if (voteVersions.current.get(reviewId) !== version) return;

        setList((current) => ({
          ...current,
          items: current.items.map((review) =>
            review.id === reviewId
              ? { ...review, helpfulCount: result.helpfulCount, votedHelpful: result.votedHelpful }
              : review
          ),
        }));
      } catch (error) {
        if (voteVersions.current.get(reviewId) === version && previous) {
          const restore = previous;
          setList((current) => ({
            ...current,
            items: current.items.map((review) => (review.id === reviewId ? restore : review)),
          }));
        }
        throw error;
      }
    },
    []
  );

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    status,
    stats: listReady ? list.stats : null,
    reviews: status === 'ready' ? list.items : [],
    totalResults: listReady ? list.totalResults : 0,
    hasMore: status === 'ready' && list.page < list.totalPages,
    loadingMore: list.loadingMore,
    moreFailed: list.moreFailed,
    loadMore,
    retry,
    myReview: mineStatus === 'ready' ? mine.review : null,
    mineStatus,
    save,
    remove,
    vote,
  };
}