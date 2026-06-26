"use client";

import { useMemo, useState } from "react";
import { db } from "@/lib/db";
import AuthGate from "@/components/AuthGate";
import MemeCard from "@/components/gallery/MemeCard";
import MemeLightbox from "@/components/gallery/MemeLightbox";
import type { MemeWithRelations } from "@/lib/types";

function firstOf<T>(value: T | T[] | undefined | null): T | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

export default function GalleryPage() {
  const { user } = db.useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const { isLoading, error, data } = db.useQuery({
    memes: {
      author: {},
      votes: {},
      textLayers: {},
    },
  });

  const memes = ((data?.memes ?? []) as MemeWithRelations[])
    .slice()
    .sort((a, b) => {
      const av = ((a as any).votes ?? []).length;
      const bv = ((b as any).votes ?? []).length;
      if (bv !== av) return bv - av;
      return Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0);
    });

  const viewingMeme = useMemo(
    () => memes.find((meme) => meme.id === viewingId) ?? null,
    [memes, viewingId],
  );

  const viewingImageSrc = viewingMeme
    ? (viewingMeme as any).imageData ||
      firstOf<any>((viewingMeme as any).image)?.url ||
      null
    : null;
  const viewingAuthor = viewingMeme
    ? firstOf<any>((viewingMeme as any).author)
    : undefined;
  const viewingAuthorName =
    viewingAuthor?.nickname || viewingAuthor?.email || "Anonymous";

  return (
    <main className="galleryPage">
      <header className="galleryHeader">
        <h1>Gallery</h1>
        <p>Fresh memes from the community. Sign in to upvote your favorites.</p>
      </header>

      {error ? (
        <p className="galleryStatus error">
          Could not load memes: {error.message}
        </p>
      ) : isLoading ? (
        <p className="galleryStatus">Loading memes…</p>
      ) : memes.length === 0 ? (
        <p className="galleryStatus">
          No memes yet. Be the first to post one!
        </p>
      ) : (
        <div className="galleryGrid">
          {memes.map((meme) => (
            <MemeCard
              key={meme.id}
              meme={meme}
              userId={user?.id ?? null}
              onRequireAuth={() => setShowAuth(true)}
              onOpen={() => setViewingId(meme.id)}
            />
          ))}
        </div>
      )}

      {viewingMeme && viewingImageSrc ? (
        <MemeLightbox
          imageSrc={viewingImageSrc}
          caption={viewingMeme.caption}
          authorName={viewingAuthorName}
          onClose={() => setViewingId(null)}
        />
      ) : null}

      {showAuth ? (
        <AuthGate
          title="Sign in to upvote"
          subtitle="Create an account or sign in to upvote memes."
          onClose={() => setShowAuth(false)}
        />
      ) : null}
    </main>
  );
}
