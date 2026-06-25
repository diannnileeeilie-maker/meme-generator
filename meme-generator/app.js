const els = {
  uploadButton: document.getElementById('uploadButton'),
  fileInput: document.getElementById('fileInput'),
  templateGrid: document.getElementById('templateGrid'),
  templateStatus: document.getElementById('templateStatus'),
  topText: document.getElementById('topText'),
  bottomText: document.getElementById('bottomText'),
  fontSize: document.getElementById('fontSize'),
  fontSizeValue: document.getElementById('fontSizeValue'),
  resetButton: document.getElementById('resetButton'),
  downloadButton: document.getElementById('downloadButton'),
  canvas: document.getElementById('memeCanvas'),
};

const TEMPLATES = [
  { id: 'img-1588', name: 'Template 1', src: './asset/IMG_1588.JPG' },
  { id: 'img-1589', name: 'Template 2', src: './asset/IMG_1589.JPG' },
  { id: 'img-1590', name: 'Template 3', src: './asset/IMG_1590.JPG' },
  { id: 'img-1591', name: 'Template 4', src: './asset/IMG_1591.PNG' },
];

const ctx = els.canvas.getContext('2d');

const state = {
  image: null,
  selectedTemplateId: null,
  drawWidth: els.canvas.width,
  drawHeight: els.canvas.height,
  fontSize: Number(els.fontSize.value),
  topText: '',
  bottomText: '',
  textPos: {
    top: { x: els.canvas.width / 2, y: 24, moved: false },
    bottom: { x: els.canvas.width / 2, y: els.canvas.height - 24, moved: false },
  },
  drag: {
    active: false,
    target: null,
    offsetX: 0,
    offsetY: 0,
    pointerId: null,
  },
  lastTextBounds: {
    top: null,
    bottom: null,
  },
  dirty: true,
  rafId: null,
};

function scheduleRender() {
  if (!state.dirty) state.dirty = true;
  if (state.rafId !== null) return;
  state.rafId = window.requestAnimationFrame(() => {
    state.rafId = null;
    if (state.dirty) render();
  });
}

function clearCanvas() {
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
}

function drawPlaceholder() {
  clearCanvas();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);

  ctx.fillStyle = 'rgba(107, 114, 128, 0.75)';
  ctx.font = '500 16px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Pick a template or upload an image', els.canvas.width / 2, els.canvas.height / 2);
}

function fitToPreview(imageWidth, imageHeight, maxWidth) {
  const scale = Math.min(1, maxWidth / imageWidth);
  return {
    width: Math.round(imageWidth * scale),
    height: Math.round(imageHeight * scale),
  };
}

function setCanvasSize(width, height) {
  els.canvas.width = width;
  els.canvas.height = height;
}

function normalizeText(value) {
  return (value || '').trim();
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getCanvasPointFromEvent(e) {
  const rect = els.canvas.getBoundingClientRect();
  const clientX = 'clientX' in e ? e.clientX : 0;
  const clientY = 'clientY' in e ? e.clientY : 0;
  const x = ((clientX - rect.left) / rect.width) * els.canvas.width;
  const y = ((clientY - rect.top) / rect.height) * els.canvas.height;
  return { x, y };
}

function wrapLines(text, maxTextWidth) {
  const raw = normalizeText(text);
  if (!raw) return [];

  const words = raw.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxTextWidth) {
      line = candidate;
      continue;
    }

    if (line) lines.push(line);
    line = word;

    if (ctx.measureText(line).width <= maxTextWidth) continue;

    let chunk = '';
    for (const ch of word) {
      const cand = chunk + ch;
      if (ctx.measureText(cand).width <= maxTextWidth) {
        chunk = cand;
        continue;
      }
      if (chunk) lines.push(chunk);
      chunk = ch;
    }
    line = chunk;
  }

  if (line) lines.push(line);
  return lines;
}

function computeTextBounds({ lines, x, y, baseline, lineHeight, strokeWidth }) {
  if (!lines.length) return null;

  const widths = lines.map((l) => ctx.measureText(l).width);
  const textWidth = Math.max(...widths);
  const textHeight = lineHeight * lines.length;

  const pad = Math.max(6, Math.round(strokeWidth * 1.2));
  const left = x - textWidth / 2 - pad;
  const right = x + textWidth / 2 + pad;

  let top;
  let bottom;
  if (baseline === 'top') {
    top = y - pad;
    bottom = y + textHeight + pad;
  } else {
    top = y - textHeight - pad;
    bottom = y + pad;
  }

  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

function drawMemeText({ text, x, y, baseline, maxWidth, lineHeight, strokeWidth }) {
  const lines = wrapLines(text, maxWidth);
  if (!lines.length) return { lines: [], bounds: null };

  ctx.textAlign = 'center';
  ctx.textBaseline = baseline;

  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';

  for (let i = 0; i < lines.length; i += 1) {
    const lineY = baseline === 'top' ? y + i * lineHeight : y - (lines.length - 1 - i) * lineHeight;
    ctx.strokeText(lines[i], x, lineY);
    ctx.fillText(lines[i], x, lineY);
  }

  return {
    lines,
    bounds: computeTextBounds({ lines, x, y, baseline, lineHeight, strokeWidth }),
  };
}

function render() {
  state.dirty = false;
  state.lastTextBounds.top = null;
  state.lastTextBounds.bottom = null;

  if (!state.image) {
    els.downloadButton.disabled = true;
    els.resetButton.disabled = true;
    drawPlaceholder();
    return;
  }

  clearCanvas();
  ctx.drawImage(state.image, 0, 0, state.drawWidth, state.drawHeight);

  const fontSize = state.fontSize;
  const padding = Math.max(12, Math.round(fontSize * 0.35));
  const maxTextWidth = els.canvas.width - padding * 2;
  const lineHeight = Math.round(fontSize * 1.1);
  const strokeWidth = Math.max(2, Math.round(fontSize / 10));

  ctx.font = `900 ${fontSize}px Impact, "Arial Black", ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif`;

  const topDefaultY = padding;
  const bottomDefaultY = els.canvas.height - padding;

  if (!state.textPos.top.moved) {
    state.textPos.top.x = els.canvas.width / 2;
    state.textPos.top.y = topDefaultY;
  }
  if (!state.textPos.bottom.moved) {
    state.textPos.bottom.x = els.canvas.width / 2;
    state.textPos.bottom.y = bottomDefaultY;
  }

  const topRes = drawMemeText({
    text: state.topText,
    x: state.textPos.top.x,
    y: state.textPos.top.y,
    baseline: 'top',
    maxWidth: maxTextWidth,
    lineHeight,
    strokeWidth,
  });

  const bottomRes = drawMemeText({
    text: state.bottomText,
    x: state.textPos.bottom.x,
    y: state.textPos.bottom.y,
    baseline: 'bottom',
    maxWidth: maxTextWidth,
    lineHeight,
    strokeWidth,
  });

  state.lastTextBounds.top = topRes.bounds;
  state.lastTextBounds.bottom = bottomRes.bounds;

  els.downloadButton.disabled = false;
  els.resetButton.disabled = false;
}

async function loadImageElement(src) {
  let imageSrc = src;
  let blobUrl = null;

  const isInline = src.startsWith('data:') || src.startsWith('blob:');
  const canFetch = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  if (!isInline && canFetch) {
    const response = await fetch(src);
    if (!response.ok) {
      throw new Error(`Could not load image (${response.status}).`);
    }
    const blob = await response.blob();
    blobUrl = URL.createObjectURL(blob);
    imageSrc = blobUrl;
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not load the selected image.'));
      image.src = imageSrc;
    });
    return img;
  } finally {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }
}

function setTemplateStatus(message, isError = false) {
  if (!els.templateStatus) return;
  if (!message) {
    els.templateStatus.hidden = true;
    els.templateStatus.textContent = '';
    els.templateStatus.classList.remove('error');
    return;
  }
  els.templateStatus.hidden = false;
  els.templateStatus.textContent = message;
  els.templateStatus.classList.toggle('error', isError);
}

function setTemplateLoading(templateId, isLoading) {
  if (!els.templateGrid) return;
  for (const button of els.templateGrid.querySelectorAll('.templateItem')) {
    const loading = isLoading && button.dataset.templateId === templateId;
    button.classList.toggle('loading', loading);
    button.disabled = isLoading;
  }
}

function applyLoadedImage(img) {
  const { width, height } = fitToPreview(img.naturalWidth, img.naturalHeight, 800);
  setCanvasSize(width, height);

  state.image = img;
  state.drawWidth = width;
  state.drawHeight = height;
  state.textPos.top = { x: width / 2, y: 24, moved: false };
  state.textPos.bottom = { x: width / 2, y: height - 24, moved: false };

  scheduleRender();
}

function setSelectedTemplate(templateId) {
  state.selectedTemplateId = templateId;
  if (!els.templateGrid) return;
  for (const button of els.templateGrid.querySelectorAll('.templateItem')) {
    button.classList.toggle('selected', button.dataset.templateId === templateId);
  }
}

function renderTemplateGallery() {
  if (!els.templateGrid) return;

  els.templateGrid.innerHTML = '';

  for (const template of TEMPLATES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'templateItem';
    button.dataset.templateId = template.id;
    button.setAttribute('aria-label', `Use ${template.name}`);

    const img = document.createElement('img');
    img.className = 'templateThumb';
    img.src = template.src;
    img.alt = template.name;
    img.loading = 'lazy';
    img.draggable = false;

    const label = document.createElement('span');
    label.className = 'templateName';
    label.textContent = template.name;

    button.append(img, label);
    button.addEventListener('click', (e) => {
      e.preventDefault();
      selectTemplate(template.id);
    });
    els.templateGrid.appendChild(button);
  }
}

async function selectTemplate(templateId) {
  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template) return;

  setTemplateStatus('Loading template...');
  setTemplateLoading(templateId, true);

  try {
    const img = await loadImageElement(template.src);
    setSelectedTemplate(template.id);
    applyLoadedImage(img);
    setTemplateStatus('');
  } catch (err) {
    setSelectedTemplate(null);
    const message = err instanceof Error ? err.message : 'Something went wrong loading the template.';
    setTemplateStatus(message, true);
  } finally {
    setTemplateLoading(null, false);
  }
}

async function loadImageFromFile(file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(dataUrl);
  setSelectedTemplate(null);
  applyLoadedImage(img);
}

function downloadPng() {
  if (!state.image) return;
  const a = document.createElement('a');
  a.download = 'meme.png';
  a.href = els.canvas.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}

els.uploadButton.addEventListener('click', () => {
  els.fileInput.click();
});

els.fileInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    await loadImageFromFile(file);
  } catch (err) {
    state.image = null;
    setSelectedTemplate(null);
    drawPlaceholder();
    els.downloadButton.disabled = true;
    els.resetButton.disabled = true;
    window.alert(err instanceof Error ? err.message : 'Something went wrong loading the image.');
  } finally {
    els.fileInput.value = '';
  }
});

els.topText.addEventListener('input', () => {
  state.topText = els.topText.value.toUpperCase();
  scheduleRender();
});

els.bottomText.addEventListener('input', () => {
  state.bottomText = els.bottomText.value.toUpperCase();
  scheduleRender();
});

els.fontSize.addEventListener('input', () => {
  state.fontSize = Number(els.fontSize.value);
  els.fontSizeValue.textContent = String(state.fontSize);
  scheduleRender();
});

els.downloadButton.addEventListener('click', downloadPng);

els.resetButton.addEventListener('click', () => {
  if (!state.image) return;
  state.textPos.top.moved = false;
  state.textPos.bottom.moved = false;
  scheduleRender();
});

function hitTestTextBlock(point) {
  const candidates = [
    { key: 'top', bounds: state.lastTextBounds.top },
    { key: 'bottom', bounds: state.lastTextBounds.bottom },
  ];

  for (const c of candidates) {
    const b = c.bounds;
    if (!b) continue;
    if (point.x >= b.left && point.x <= b.right && point.y >= b.top && point.y <= b.bottom) return c.key;
  }
  return null;
}

function setCanvasCursor(cursor) {
  els.canvas.style.cursor = cursor;
}

els.canvas.addEventListener('pointerdown', (e) => {
  if (!state.image) return;
  const point = getCanvasPointFromEvent(e);
  const target = hitTestTextBlock(point);
  if (!target) return;

  e.preventDefault();
  els.canvas.setPointerCapture(e.pointerId);

  const pos = state.textPos[target];
  state.drag.active = true;
  state.drag.target = target;
  state.drag.pointerId = e.pointerId;
  state.drag.offsetX = point.x - pos.x;
  state.drag.offsetY = point.y - pos.y;
  setCanvasCursor('grabbing');
});

els.canvas.addEventListener('pointermove', (e) => {
  if (!state.image) return;
  const point = getCanvasPointFromEvent(e);

  if (state.drag.active && state.drag.pointerId === e.pointerId && state.drag.target) {
    e.preventDefault();
    const key = state.drag.target;
    const pos = state.textPos[key];

    const padding = Math.max(12, Math.round(state.fontSize * 0.35));
    const x = clamp(point.x - state.drag.offsetX, padding, els.canvas.width - padding);
    const y = clamp(point.y - state.drag.offsetY, padding, els.canvas.height - padding);

    pos.x = x;
    pos.y = y;
    pos.moved = true;
    scheduleRender();
    return;
  }

  const hovering = hitTestTextBlock(point);
  setCanvasCursor(hovering ? 'grab' : 'default');
});

function endDrag(e) {
  if (!state.drag.active) return;
  if (state.drag.pointerId !== null && e.pointerId !== state.drag.pointerId) return;

  state.drag.active = false;
  state.drag.target = null;
  state.drag.offsetX = 0;
  state.drag.offsetY = 0;
  state.drag.pointerId = null;
  setCanvasCursor('default');
}

els.canvas.addEventListener('pointerup', endDrag);
els.canvas.addEventListener('pointercancel', endDrag);
els.canvas.addEventListener('pointerleave', (e) => {
  if (state.drag.active) return;
  if (e.buttons) return;
  setCanvasCursor('default');
});

drawPlaceholder();
renderTemplateGallery();
