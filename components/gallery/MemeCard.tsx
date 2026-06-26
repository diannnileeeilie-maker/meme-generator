"use client";

import type { MemeWithRelations } from "@/lib/types";
import UpvoteButton from "./UpvoteButton";

type Props = {
  meme: MemeWithRelations;
  userId: string | null;
  onRequireAuth: () => void;
  onOpen: () => void;
};

function firstOf<T>(value: T | T[] | undefined | null): T | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

export default function MemeCard({ meme, userId, onRequireAuth, onOpen }: Props) {
  const author = firstOf<any>((meme as any).author);
  const votes = ((meme as any).votes ?? []) as { key?: string }[];
  const imageSrc =
    (meme as any).imageData || firstOf<any>((meme as any).image)?.url || null;

  const count = votes.length;
  const voted = Boolean(
    userId && votes.some((v) => v.key === `${userId}:${meme.id}`),
  );
  const authorName = author?.nickname || author?.email || "Anonymous";

  return (
    <article className="memeCard glass">
      <button
        type="button"
        className="memeImageWrap memeImageBtn"
        onClick={onOpen}
        disabled={!imageSrc}
        aria-label={imageSrc ? "View meme fullscreen" : "No image"}
      >
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="memeImage" src={imageSrc} alt={meme.caption || "Meme"} />
        ) : (
          <div className="memeImage memeImagePlaceholder">No image</div>
        )}
      </button>

      <div className="memeMeta">
        <div className="memeMetaText">
          {meme.caption ? <p className="memeCaption">{meme.caption}</p> : null}
          <p className="memeAuthor">by {authorName}</p>
        </div>
        <UpvoteButton
          memeId={meme.id}
          count={count}
          voted={voted}
          userId={userId}
          onRequireAuth={onRequireAuth}
        />
      </div>
    </article>
  );
}
