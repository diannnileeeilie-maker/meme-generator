"use client";

import { id } from "@instantdb/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "@/lib/db";
import { exportBlob, exportDataUrl, fitCanvasDimensions, loadImage } from "@/lib/canvas";
import { useMemeEditor } from "@/hooks/useMemeEditor";
import AuthGate from "@/components/AuthGate";
import CanvasStage from "./CanvasStage";
import TemplateSidebar from "./TemplateSidebar";
import Toolbar from "./Toolbar";
import Topbar from "./Topbar";

type Status = { message: string; error?: boolean } | null;

export default function MemeEditor() {
  const { state, actions, selectedLayer } = useMemeEditor();
  const { user } = db.useAuth();

  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [caption, setCaption] = useState("");
  const [posting, setPosting] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [pendingPost, setPendingPost] = useState(false);

  // Load the background image whenever the source changes; fit the canvas to it.
  useEffect(() => {
    if (!state.backgroundSrc) {
      setImage(null);
      return;
    }
    let cancelled = false;
    loadImage(state.backgroundSrc)
      .then((img) => {
        if (cancelled) return;
        setImage(img);
        actions.setSize(fitCanvasDimensions(img.naturalWidth, img.naturalHeight));
        setStatus(null);
      })
      .catch(() => {
        if (!cancelled) setStatus({ message: "Could not load image.", error: true });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.backgroundSrc]);

  const applyTemplate = (src: string, templateId: string | null) => {
    setStatus({ message: "Loading template…" });
    actions.setBackground(src, templateId);
  };

  const applyFile = (file: File) => {
    const reader = new FileReader();
    reader.onerror = () =>
      setStatus({ message: "Could not read the file.", error: true });
    reader.onload = () => actions.setBackground(String(reader.result), null);
    reader.readAsDataURL(file);
  };

  const handleExport = async () => {
    if (!image) return;
    try {
      const blob = await exportBlob(image, state.canvasSize, state.layers);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = "meme.png";
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setStatus({ message: "Export failed.", error: true });
    }
  };

  const doPost = useCallback(async () => {
    if (!image || !user) return;
    setPosting(true);
    setStatus({ message: "Posting your meme…" });
    try {
      const imageData = exportDataUrl(image, state.canvasSize, state.layers);
      const memeId = id();

      const txns = [
        db.tx.memes[memeId]
          .update({
            caption: caption.trim() || undefined,
            createdAt: Date.now(),
            width: state.canvasSize.width,
            height: state.canvasSize.height,
            imageData,
          })
          .link({ author: user.id }),
        ...state.layers.map((layer, index) =>
          db.tx.textLayers[id()]
            .update({
              text: layer.text,
              x: layer.x,
              y: layer.y,
              width: layer.width,
              fontSize: layer.fontSize,
              color: layer.color,
              fontFamily: layer.fontFamily,
              order: layer.order ?? index,
            })
            .link({ meme: memeId }),
        ),
      ];

      await db.transact(txns);
      setStatus({ message: "Posted! See it in the gallery." });
    } catch (err: any) {
      setStatus({
        message: err?.body?.message ?? "Could not post. Try again.",
        error: true,
      });
    } finally {
      setPosting(false);
    }
  }, [image, user, state.canvasSize, state.layers, caption]);

  const handlePost = () => {
    if (!image) return;
    if (!user) {
      setPendingPost(true);
      setShowAuth(true);
      return;
    }
    void doPost();
  };

  // Resume a queued post once the user signs in.
  const pendingRef = useRef(pendingPost);
  pendingRef.current = pendingPost;
  useEffect(() => {
    if (user && pendingRef.current) {
      setPendingPost(false);
      void doPost();
    }
  }, [user, doPost]);

  return (
    <div className="editor">
      <Topbar
        caption={caption}
        onCaptionChange={setCaption}
        onUpload={applyFile}
        onExport={handleExport}
        onPost={handlePost}
        hasImage={Boolean(image)}
        posting={posting}
      />

      <div className="workspace">
        <TemplateSidebar
          selectedTemplateId={state.selectedTemplateId}
          status={status?.message ?? null}
          statusError={status?.error}
          onSelect={applyTemplate}
        />
        <CanvasStage
          image={image}
          size={state.canvasSize}
          layers={state.layers}
          selectedId={state.selectedId}
          onSelect={actions.selectLayer}
          onClearSelection={() => actions.selectLayer(null)}
          onChangeLayer={actions.updateLayer}
          onApplyTemplate={applyTemplate}
          onApplyFile={applyFile}
        />
      </div>

      <Toolbar
        layer={selectedLayer}
        hasImage={Boolean(image)}
        canvasSize={state.canvasSize}
        onAdd={actions.addLayer}
        onDelete={actions.deleteSelected}
        onChange={(patch) =>
          state.selectedId && actions.updateLayer(state.selectedId, patch)
        }
      />

      {showAuth ? (
        <AuthGate
          title="Sign in to post"
          subtitle="Create an account or sign in to publish your meme to the gallery."
          onClose={() => setShowAuth(false)}
        />
      ) : null}
    </div>
  );
}
