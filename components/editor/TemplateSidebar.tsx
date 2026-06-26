"use client";

import { TEMPLATES } from "@/lib/templates";

type Props = {
  selectedTemplateId: string | null;
  status: string | null;
  statusError?: boolean;
  onSelect: (src: string, id: string) => void;
};

export default function TemplateSidebar({
  selectedTemplateId,
  status,
  statusError,
  onSelect,
}: Props) {
  return (
    <aside className="sidebar glass">
      <div className="sidebarHeader">
        <h2>Templates</h2>
        <p>Drag onto the canvas or click to apply</p>
      </div>

      <div className="templateList" aria-label="Image templates">
        {TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            className={`templateCard${
              template.id === selectedTemplateId ? " selected" : ""
            }`}
            draggable
            onClick={() => onSelect(template.src, template.id)}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/template-src", template.src);
              e.dataTransfer.setData("text/template-id", template.id);
              e.dataTransfer.effectAllowed = "copy";
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="templateThumb"
              src={template.src}
              alt={template.name}
              draggable={false}
            />
            <span className="templateName">{template.name}</span>
          </button>
        ))}
      </div>

      {status ? (
        <p className={`templateStatus${statusError ? " error" : ""}`}>
          {status}
        </p>
      ) : null}
    </aside>
  );
}
