"use client";

import { useRef } from "react";

type Props = {
  caption: string;
  onCaptionChange: (value: string) => void;
  onUpload: (file: File) => void;
  onExport: () => void;
  onPost: () => void;
  hasImage: boolean;
  posting: boolean;
};

export default function Topbar({
  caption,
  onCaptionChange,
  onUpload,
  onExport,
  onPost,
  hasImage,
  posting,
}: Props) {
  const fileInput = useRef<HTMLInputElement | null>(null);

  return (
    <header className="topbar glass">
      <div className="topbarBrand">
        <span className="brandMark" aria-hidden="true" />
        <div>
          <h1>Meme Studio</h1>
          <p className="topbarSub">Create &amp; post your meme</p>
        </div>
      </div>

      <div className="topbarActions">
        <input
          className="toolbarInput captionInput"
          type="text"
          placeholder="Add a caption (optional)"
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
        />
        <button
          className="btn"
          type="button"
          onClick={() => fileInput.current?.click()}
        >
          Upload image
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
        <button
          className="btn"
          type="button"
          onClick={onExport}
          disabled={!hasImage}
        >
          Export PNG
        </button>
        <button
          className="btn btnPrimary"
          type="button"
          onClick={onPost}
          disabled={!hasImage || posting}
        >
          {posting ? "Posting…" : "Post meme"}
        </button>
      </div>
    </header>
  );
}
