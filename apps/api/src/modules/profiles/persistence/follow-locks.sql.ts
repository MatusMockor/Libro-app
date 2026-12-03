export const LOCK_FOLLOWS_OF = `
  SELECT pg_advisory_xact_lock(hashtextextended('profiles.follows/' || $1::text, 0))
`;

export const BLOCKED_EITHER_WAY = `
  EXISTS (
    SELECT 1 FROM profiles.blocks AS block
    WHERE (block.blocker_id = $1 AND block.blocked_id = $2)
       OR (block.blocker_id = $2 AND block.blocked_id = $1)
  )
`;
