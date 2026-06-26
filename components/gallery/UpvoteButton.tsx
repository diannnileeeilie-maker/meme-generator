"use client";

import { lookup } from "@instantdb/react";
import { db } from "@/lib/db";

type Props = {
  memeId: string;
  count: number;
  voted: boolean;
  userId: string | null;
  onRequireAuth: () => void;
};

export default function UpvoteButton({
  memeId,
  count,
  voted,
  userId,
  onRequireAuth,
}: Props) {
  const toggle = () => {
    if (!userId) {
      onRequireAuth();
      return;
    }
    const key = `${userId}:${memeId}`;
    if (voted) {
      db.transact(db.tx.votes[lookup("key", key)].delete());
    } else {
      db.transact(
        db.tx.votes[lookup("key", key)]
          .update({ createdAt: Date.now() })
          .link({ meme: memeId, voter: userId }),
      );
    }
  };

  return (
    <button
      type="button"
      className={`upvoteBtn${voted ? " voted" : ""}`}
      onClick={toggle}
      aria-pressed={voted}
      title={voted ? "Remove upvote" : "Upvote"}
    >
      <span className="upvoteArrow" aria-hidden="true">
        ▲
      </span>
      <span className="upvoteCount">{count}</span>
    </button>
  );
}
