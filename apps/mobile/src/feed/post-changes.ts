import type { Post, ReactionOption } from './activity-feed';

export function withLike(post: Post, liked: boolean): Post {
  if (post.likedByMe === liked) {
    return post;
  }

  return { ...post, likedByMe: liked, likeCount: Math.max(0, post.likeCount + (liked ? 1 : -1)) };
}

export function withReaction(
  post: Post,
  option: ReactionOption,
  reacted: boolean,
  order: readonly ReactionOption[],
): Post {
  const current = post.reactions.find((reaction) => reaction.key === option.key);
  if ((current?.reactedByMe ?? false) === reacted) {
    return post;
  }

  const count = (current?.count ?? 0) + (reacted ? 1 : -1);
  const others = post.reactions.filter((reaction) => reaction.key !== option.key);
  if (count <= 0) {
    return { ...post, reactions: others };
  }

  const changed = { key: option.key, emoji: option.emoji, count, reactedByMe: reacted };

  return { ...post, reactions: sortedByOrder([...others, changed], order) };
}

function sortedByOrder<T extends { readonly key: string }>(
  reactions: readonly T[],
  order: readonly ReactionOption[],
): T[] {
  const position = (key: string) => {
    const index = order.findIndex((option) => option.key === key);

    return index === -1 ? order.length : index;
  };

  return [...reactions].sort((left, right) => position(left.key) - position(right.key));
}
