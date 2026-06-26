"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

type Props = {
  imageSrc: string;
  caption?: string | null;
  authorName: string;
  onClose: () => void;
};

export default function MemeLightbox({
  imageSrc,
  caption,
  authorName,
  onClose,
}: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="memeLightbox"
      role="dialog"
      aria-modal="true"
      aria-label={caption || "Meme fullscreen view"}
      onClick={onClose}
    >
      <button
        type="button"
        className="memeLightboxClose"
        aria-label="Close fullscreen"
        onClick={onClose}
      >
        ×
      </button>

      <figure
        className="memeLightboxFigure glass"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="memeLightboxImage" src={imageSrc} alt={caption || "Meme"} />
        <figcaption className="memeLightboxCaption">
          {caption ? <p className="memeLightboxTitle">{caption}</p> : null}
          <p className="memeLightboxAuthor">by {authorName}</p>
        </figcaption>
      </figure>
    </div>,
    document.body,
  );
}
