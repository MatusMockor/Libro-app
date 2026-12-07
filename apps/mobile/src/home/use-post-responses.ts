import { useEffect, useMemo, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import type { Post, PostResponses, ReactionOption } from '../feed/activity-feed';
import { withLike, withReaction } from '../feed/post-changes';
import type { Posts } from '../feed/posts';

const POST_GONE = 'post_not_found';

interface OwnResponse {
  readonly liked: boolean | undefined;
  readonly reactions: ReadonlyMap<string, boolean>;
}

interface Ledger {
  readonly responses: ReadonlyMap<string, OwnResponse>;
  readonly photos: ReadonlyMap<string, Post['photos']>;
  readonly pending: ReadonlySet<string>;
  readonly problems: ReadonlyMap<string, ApiProblem>;
  readonly removed: ReadonlySet<string>;
}

export interface PostResponseControl {
  readonly view: (post: Post) => Post;
  readonly isPending: (postId: string) => boolean;
  readonly problemOf: (postId: string) => ApiProblem | undefined;
  readonly isRemoved: (postId: string) => boolean;
  readonly toggleLike: (post: Post) => void;
  readonly toggleReaction: (post: Post, option: ReactionOption) => void;
  readonly refreshPhotos: (postId: string) => void;
}

export interface PostResponseDependencies {
  readonly responses: PostResponses;
  readonly posts: Posts;
  readonly reactionOptions: readonly ReactionOption[];
  readonly onRemoved: () => void;
}

const NO_RESPONSE: OwnResponse = { liked: undefined, reactions: new Map() };

const EMPTY_LEDGER: Ledger = {
  responses: new Map(),
  photos: new Map(),
  pending: new Set(),
  problems: new Map(),
  removed: new Set(),
};

export function usePostResponses({
  responses,
  posts,
  reactionOptions,
  onRemoved,
}: PostResponseDependencies): PostResponseControl {
  const [ledger, setLedger] = useState<Ledger>(EMPTY_LEDGER);
  const pending = useRef(new Set<string>());
  const latestOnRemoved = useRef(onRemoved);

  useEffect(() => {
    latestOnRemoved.current = onRemoved;
  }, [onRemoved]);

  return useMemo(() => {
    const view = (post: Post) => viewOf(post, ledger, reactionOptions);

    const gone = (postId: string) => {
      setLedger((current) => ({ ...current, removed: withItem(current.removed, postId) }));
      latestOnRemoved.current();
    };

    const run = (
      postId: string,
      request: () => Promise<Outcome<void>>,
      record: (own: OwnResponse) => OwnResponse,
    ) => {
      if (pending.current.has(postId)) {
        return;
      }

      pending.current.add(postId);
      setLedger((current) => ({
        ...current,
        pending: withItem(current.pending, postId),
        problems: withoutKey(current.problems, postId),
      }));
      void request().then((outcome) => {
        pending.current.delete(postId);
        setLedger((current) => settled(current, postId, outcome, record));
        if (!outcome.ok && outcome.problem.code === POST_GONE) {
          gone(postId);
        }
      });
    };

    return {
      view,
      isPending: (postId) => ledger.pending.has(postId),
      problemOf: (postId) => ledger.problems.get(postId),
      isRemoved: (postId) => ledger.removed.has(postId),
      toggleLike: (post) => {
        const liked = !view(post).likedByMe;
        run(
          post.id,
          () => (liked ? responses.like(post.id) : responses.unlike(post.id)),
          (own) => ({ ...own, liked }),
        );
      },
      toggleReaction: (post, option) => {
        const reacted = !reactedByMe(view(post), option.key);
        run(
          post.id,
          () =>
            reacted ? responses.react(post.id, option.key) : responses.unreact(post.id, option.key),
          (own) => ({ ...own, reactions: withEntry(own.reactions, option.key, reacted) }),
        );
      },
      refreshPhotos: (postId) => {
        void posts.find(postId).then((outcome) => {
          if (outcome.ok) {
            setLedger((current) => ({
              ...current,
              photos: withEntry(current.photos, postId, outcome.value.photos),
            }));
            return;
          }

          if (outcome.problem.code === POST_GONE) {
            gone(postId);
          }
        });
      },
    };
  }, [ledger, responses, posts, reactionOptions]);
}

function viewOf(post: Post, ledger: Ledger, options: readonly ReactionOption[]): Post {
  const photos = ledger.photos.get(post.id);
  const fresh = photos === undefined ? post : { ...post, photos };
  const own = ledger.responses.get(post.id);
  if (own === undefined) {
    return fresh;
  }

  const liked = own.liked === undefined ? fresh : withLike(fresh, own.liked);

  return Array.from(own.reactions).reduce((current, [key, reacted]) => {
    const option = optionOf(key, current, options);

    return option === undefined ? current : withReaction(current, option, reacted, options);
  }, liked);
}

function optionOf(
  key: string,
  post: Post,
  options: readonly ReactionOption[],
): ReactionOption | undefined {
  return (
    options.find((option) => option.key === key) ??
    post.reactions.find((reaction) => reaction.key === key)
  );
}

export function reactedByMe(post: Post, key: string): boolean {
  return post.reactions.some((reaction) => reaction.key === key && reaction.reactedByMe);
}

function settled(
  ledger: Ledger,
  postId: string,
  outcome: Outcome<void>,
  record: (own: OwnResponse) => OwnResponse,
): Ledger {
  const pendingNow = withoutItem(ledger.pending, postId);
  if (!outcome.ok) {
    return {
      ...ledger,
      pending: pendingNow,
      problems: withEntry(ledger.problems, postId, outcome.problem),
    };
  }

  const own = record(ledger.responses.get(postId) ?? NO_RESPONSE);

  return { ...ledger, pending: pendingNow, responses: withEntry(ledger.responses, postId, own) };
}

function withEntry<K, V>(map: ReadonlyMap<K, V>, key: K, value: V): ReadonlyMap<K, V> {
  return new Map(map).set(key, value);
}

function withoutKey<K, V>(map: ReadonlyMap<K, V>, key: K): ReadonlyMap<K, V> {
  if (!map.has(key)) {
    return map;
  }

  const next = new Map(map);
  next.delete(key);

  return next;
}

function withItem<T>(set: ReadonlySet<T>, item: T): ReadonlySet<T> {
  return new Set(set).add(item);
}

function withoutItem<T>(set: ReadonlySet<T>, item: T): ReadonlySet<T> {
  const next = new Set(set);
  next.delete(item);

  return next;
}
