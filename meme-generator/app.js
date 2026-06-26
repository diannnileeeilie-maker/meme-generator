const TEMPLATES = [
  { id: 'img-1588', name: 'Template 1', src: './asset/IMG_1588.JPG' },
  { id: 'img-1589', name: 'Template 2', src: './asset/IMG_1589.JPG' },
  { id: 'img-1590', name: 'Template 3', src: './asset/IMG_1590.JPG' },
  { id: 'img-1591', name: 'Template 4', src: './asset/IMG_1591.PNG' },
];

const MAX_CANVAS_DIM = 1200;
const DEFAULT_CANVAS = 1080;
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

const els = {
  uploadButton: document.getElementById('uploadButton'),
  fileInput: document.getElementById('fileInput'),
  downloadButton: document.getElementById('downloadButton'),
  templateList: document.getElementById('templateList'),
  templateStatus: document.getElementById('templateStatus'),
  canvasStage: document.getElementById('canvasStage'),
  canvasViewport: document.getElementById('canvasViewport'),
  canvas: document.getElementById('memeCanvas'),
  textOverlay: document.getElementById('textOverlay'),
  dropHint: document.getElementById('dropHint'),
  addTextButton: document.getElementById('addTextButton'),
  deleteTextButton: document.getElementById('deleteTextButton'),
  textContent: document.getElementById('textContent'),
  fontSize: document.getElementById('fontSize'),
  fontSizeValue: document.getElementById('fontSizeValue'),
  textWidth: document.getElementById('textWidth'),
  textWidthValue: document.getElementById('textWidthValue'),
  textColor: document.getElementById('textColor'),
};

const ctx = els.canvas.getContext('2d');

const state = {
  background: null,
  selectedTemplateId: null,
  textLayers: [],
  selectedTextId: null,
  nextTextId: 1,
  interaction: null,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getDisplayScale() {
  const rect = els.canvas.getBoundingClientRect();
  return {
    x: rect.width / els.canvas.width,
    y: rect.height / els.canvas.height,
    rect,
  };
}

function canvasPointFromClient(clientX, clientY) {
  const { x: scaleX, y: scaleY, rect } = getDisplayScale();
  return {
    x: (clientX - rect.left) / scaleX,
    y: (clientY - rect.top) / scaleY,
  };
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

function setCanvasSize(width, height) {
  els.canvas.width = width;
  els.canvas.height = height;
}

function fitCanvasDimensions(imageWidth, imageHeight) {
  const scale = Math.min(1, MAX_CANVAS_DIM / Math.max(imageWidth, imageHeight));
  return {
    width: Math.round(imageWidth * scale),
    height: Math.round(imageHeight * scale),
  };
}

async function loadImageElement(src) {
  let imageSrc = src;
  let blobUrl = null;
  const isInline = src.startsWith('data:') || src.startsWith('blob:');
  const canFetch = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  if (!isInline && canFetch) {
    const response = await fetch(src);
    if (!response.ok) throw new Error(`Could not load image (${response.status}).`);
    const blob = await response.blob();
    blobUrl = URL.createObjectURL(blob);
    imageSrc = blobUrl;
  }

  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not load the selected image.'));
      image.src = imageSrc;
    });
  } finally {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }
}

function measureTextWithCanvas(text, width, fontSize) {
  const raw = (text || '').trim();
  if (!raw) return { lines: [], lineHeight: Math.round(fontSize * 1.1), height: Math.round(fontSize * 1.1) };

  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
  const words = raw.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (ctx.measureText(line).width > width) {
      let chunk = '';
      for (const ch of word) {
        const cand = chunk + ch;
        if (ctx.measureText(cand).width <= width) chunk = cand;
        else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      line = chunk;
    }
  }
  if (line) lines.push(line);

  const lineHeight = Math.round(fontSize * 1.1);
  const height = Math.max(lineHeight, lines.length * lineHeight);
  return { lines, lineHeight, height };
}

function drawTextLayerToCanvas(layer) {
  const { lines, lineHeight } = measureTextWithCanvas(layer.text, layer.width, layer.fontSize);
  if (!lines.length) return;

  ctx.font = `900 ${layer.fontSize}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const strokeWidth = Math.max(2, Math.round(layer.fontSize / 10));
  const centerX = layer.x + layer.width / 2;

  for (let i = 0; i < lines.length; i += 1) {
    const y = layer.y + i * lineHeight;
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = layer.color;
    ctx.strokeText(lines[i], centerX, y);
    ctx.fillText(lines[i], centerX, y);
  }
}

function renderBackgroundOnly() {
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  if (!state.background) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);
  } else {
    ctx.drawImage(state.background, 0, 0, els.canvas.width, els.canvas.height);
  }
  els.downloadButton.disabled = !state.background;
  els.dropHint.classList.toggle('hidden', Boolean(state.background));
}

function renderExportComposite() {
  renderBackgroundOnly();
  for (const layer of state.textLayers) drawTextLayerToCanvas(layer);
}

function getSelectedLayer() {
  return state.textLayers.find((l) => l.id === state.selectedTextId) || null;
}

function selectTextLayer(id) {
  state.selectedTextId = id;
  syncToolbar();

  for (const box of els.textOverlay.querySelectorAll('.textBox')) {
    const isSelected = box.dataset.id === id;
    box.classList.toggle('selected', isSelected);
    const selection = box.querySelector('.selectionUi');
    if (selection) selection.hidden = !isSelected;
  }
}

function syncToolbar(options = {}) {
  const layer = getSelectedLayer();
  const hasSelection = Boolean(layer);
  const hasImage = Boolean(state.background);
  const typing = document.activeElement === els.textContent;

  els.textContent.disabled = !hasSelection;
  els.fontSize.disabled = !hasSelection;
  els.textWidth.disabled = !hasSelection;
  els.textColor.disabled = !hasSelection;
  els.deleteTextButton.disabled = !hasSelection;
  els.addTextButton.disabled = !hasImage;

  els.textWidth.max = String(els.canvas.width);

  if (!layer) {
    if (!typing) els.textContent.value = '';
    return;
  }

  layer.width = clamp(layer.width, 80, els.canvas.width);
  layer.fontSize = clamp(layer.fontSize, 12, 200);
  layer.x = clamp(layer.x, 0, Math.max(0, els.canvas.width - layer.width));
  layer.y = clamp(layer.y, 0, Math.max(0, els.canvas.height - 20));

  if (!typing && !options.fromDrag) els.textContent.value = layer.text;
  els.fontSize.value = String(layer.fontSize);
  els.fontSizeValue.textContent = String(layer.fontSize);
  els.textWidth.value = String(Math.round(layer.width));
  els.textWidthValue.textContent = String(Math.round(layer.width));
  els.textColor.value = layer.color;
}

function createTextLayer(overrides = {}) {
  const width = overrides.width ?? 320;
  const fontSize = overrides.fontSize ?? 48;
  return {
    id: `text-${state.nextTextId++}`,
    text: overrides.text ?? 'Your text',
    x: overrides.x ?? (els.canvas.width - width) / 2,
    y: overrides.y ?? els.canvas.height * 0.12,
    width,
    fontSize,
    color: overrides.color ?? '#ffffff',
  };
}

function addTextLayer() {
  if (!state.background) return;
  const layer = createTextLayer();
  state.textLayers.push(layer);
  renderTextOverlay();
  selectTextLayer(layer.id);
}

function deleteSelectedText() {
  if (!state.selectedTextId) return;
  state.textLayers = state.textLayers.filter((l) => l.id !== state.selectedTextId);
  state.selectedTextId = null;
  syncToolbar();
  renderTextOverlay();
}

function updateSelectedLayer(patch) {
  const layer = getSelectedLayer();
  if (!layer) return;
  Object.assign(layer, patch);
  syncToolbar();
  updateBoxVisual(layer.id);
}

function strokeShadow(fontSize) {
  const s = Math.max(1, Math.round(fontSize * 0.08));
  return [
    `${-s}px ${-s}px 0 #000`,
    `${s}px ${-s}px 0 #000`,
    `${-s}px ${s}px 0 #000`,
    `${s}px ${s}px 0 #000`,
    `0 ${-s}px 0 #000`,
    `0 ${s}px 0 #000`,
    `${-s}px 0 0 #000`,
    `${s}px 0 0 #000`,
  ].join(', ');
}

function applyLayerToBox(box, layer, selected) {
  const { x: scaleX, y: scaleY } = getDisplayScale();
  const { lines, height } = measureTextWithCanvas(layer.text, layer.width, layer.fontSize);

  box.dataset.id = layer.id;
  box.classList.toggle('selected', selected);
  box.style.left = `${layer.x * scaleX}px`;
  box.style.top = `${layer.y * scaleY}px`;
  box.style.width = `${layer.width * scaleX}px`;
  box.style.minHeight = `${height * scaleY}px`;

  const body = box.querySelector('.textBoxBody');
  const content = box.querySelector('.textBoxContent');
  content.textContent = lines.length ? lines.join('\n') : ' ';
  content.style.fontSize = `${layer.fontSize * scaleY}px`;
  content.style.color = layer.color;
  content.style.textShadow = strokeShadow(layer.fontSize * scaleY);

  const selection = box.querySelector('.selectionUi');
  if (selection) selection.hidden = !selected;

  body.style.cursor = state.interaction?.layerId === layer.id && state.interaction.type === 'move' ? 'grabbing' : 'grab';
}

function updateBoxVisual(layerId) {
  const layer = state.textLayers.find((l) => l.id === layerId);
  const box = els.textOverlay.querySelector(`[data-id="${layerId}"]`);
  if (!layer || !box) return;
  applyLayerToBox(box, layer, layer.id === state.selectedTextId);
}

function createHandle(name) {
  const handle = document.createElement('span');
  handle.className = `handle handle-${name}`;
  handle.dataset.handle = name;
  return handle;
}

function syncOverlaySize() {
  const { rect } = getDisplayScale();
  els.textOverlay.style.width = `${rect.width}px`;
  els.textOverlay.style.height = `${rect.height}px`;
}

function renderTextOverlay() {
  syncOverlaySize();
  els.textOverlay.innerHTML = '';

  for (const layer of state.textLayers) {
    const selected = layer.id === state.selectedTextId;
    const box = document.createElement('div');
    box.className = 'textBox';

    const body = document.createElement('div');
    body.className = 'textBoxBody';

    const content = document.createElement('div');
    content.className = 'textBoxContent';

    const selection = document.createElement('div');
    selection.className = 'selectionUi';
    selection.innerHTML = '<div class="selectionFrame"></div>';
    for (const name of HANDLES) selection.appendChild(createHandle(name));

    body.appendChild(content);
    box.append(body, selection);

    body.addEventListener('pointerdown', (e) => onBoxPointerDown(e, layer.id));
    for (const handle of selection.querySelectorAll('.handle')) {
      handle.addEventListener('pointerdown', (e) => onHandlePointerDown(e, layer.id, handle.dataset.handle));
    }

    els.textOverlay.appendChild(box);
    applyLayerToBox(box, layer, selected);
  }
}

function onBoxPointerDown(e, layerId) {
  if (e.button !== 0) return;
  e.stopPropagation();
  e.preventDefault();

  selectTextLayer(layerId);

  const layer = state.textLayers.find((l) => l.id === layerId);
  if (!layer) return;

  const point = canvasPointFromClient(e.clientX, e.clientY);
  state.interaction = {
    type: 'move',
    layerId,
    pointerId: e.pointerId,
    startX: point.x,
    startY: point.y,
    originX: layer.x,
    originY: layer.y,
    originWidth: layer.width,
    originFontSize: layer.fontSize,
  };

  e.currentTarget.setPointerCapture(e.pointerId);
  e.currentTarget.style.cursor = 'grabbing';
}

function onHandlePointerDown(e, layerId, handle) {
  if (e.button !== 0) return;
  e.stopPropagation();
  e.preventDefault();

  selectTextLayer(layerId);

  const layer = state.textLayers.find((l) => l.id === layerId);
  if (!layer) return;

  const point = canvasPointFromClient(e.clientX, e.clientY);
  state.interaction = {
    type: 'resize',
    handle,
    layerId,
    pointerId: e.pointerId,
    startX: point.x,
    startY: point.y,
    originX: layer.x,
    originY: layer.y,
    originWidth: layer.width,
    originFontSize: layer.fontSize,
  };

  e.currentTarget.setPointerCapture(e.pointerId);
}

function applyResize(layer, interaction, dx, dy) {
  const handle = interaction.handle;
  const minWidth = 80;
  const minFont = 12;

  if (handle === 'e') {
    layer.width = clamp(interaction.originWidth + dx, minWidth, els.canvas.width - layer.x);
    return;
  }

  if (handle === 'w') {
    const right = interaction.originX + interaction.originWidth;
    layer.x = clamp(interaction.originX + dx, 0, right - minWidth);
    layer.width = clamp(right - layer.x, minWidth, els.canvas.width - layer.x);
    return;
  }

  if (handle === 's') {
    layer.fontSize = clamp(Math.round(interaction.originFontSize + dy * 0.6), minFont, 200);
    return;
  }

  if (handle === 'n') {
    const newSize = clamp(Math.round(interaction.originFontSize - dy * 0.6), minFont, 200);
    const sizeDelta = newSize - interaction.originFontSize;
    const { height: oldHeight } = measureTextWithCanvas(layer.text, layer.width, interaction.originFontSize);
    const { height: newHeight } = measureTextWithCanvas(layer.text, layer.width, newSize);
    layer.fontSize = newSize;
    layer.y = clamp(interaction.originY - (newHeight - oldHeight), 0, els.canvas.height - 20);
    return;
  }

  const isEast = handle.includes('e');
  const isWest = handle.includes('w');
  const isSouth = handle.includes('s');
  const isNorth = handle.includes('n');

  let scaleX = 1;
  let scaleY = 1;

  if (isEast) scaleX = (interaction.originWidth + dx) / interaction.originWidth;
  if (isWest) scaleX = (interaction.originWidth - dx) / interaction.originWidth;
  if (isSouth) scaleY = 1 + dy / Math.max(interaction.originFontSize * 2, 40);
  if (isNorth) scaleY = 1 - dy / Math.max(interaction.originFontSize * 2, 40);

  const scale = clamp(isEast || isWest ? scaleX : scaleY, 0.2, 4);
  const uniform = ['nw', 'ne', 'se', 'sw'].includes(handle)
    ? clamp((scaleX + scaleY) / 2, 0.2, 4)
    : scale;

  layer.width = clamp(interaction.originWidth * uniform, minWidth, els.canvas.width);
  layer.fontSize = clamp(Math.round(interaction.originFontSize * uniform), minFont, 200);

  if (isWest) {
    layer.x = clamp(interaction.originX + (interaction.originWidth - layer.width), 0, els.canvas.width - layer.width);
  }
  if (isNorth) {
    const oldH = measureTextWithCanvas(layer.text, interaction.originWidth, interaction.originFontSize).height;
    const newH = measureTextWithCanvas(layer.text, layer.width, layer.fontSize).height;
    layer.y = clamp(interaction.originY + (oldH - newH), 0, els.canvas.height - 20);
  }
}

function onPointerMove(e) {
  const interaction = state.interaction;
  if (!interaction || interaction.pointerId !== e.pointerId) return;

  const layer = state.textLayers.find((l) => l.id === interaction.layerId);
  if (!layer) return;

  const point = canvasPointFromClient(e.clientX, e.clientY);
  const dx = point.x - interaction.startX;
  const dy = point.y - interaction.startY;

  if (interaction.type === 'move') {
    layer.x = clamp(interaction.originX + dx, 0, els.canvas.width - layer.width);
    layer.y = clamp(interaction.originY + dy, 0, els.canvas.height - 20);
  } else {
    applyResize(layer, interaction, dx, dy);
  }

  syncToolbar({ fromDrag: true });
  updateBoxVisual(layer.id);
}

function onPointerUp(e) {
  const interaction = state.interaction;
  if (!interaction || interaction.pointerId !== e.pointerId) return;

  const layer = state.textLayers.find((l) => l.id === interaction.layerId);
  state.interaction = null;

  if (layer) {
    const body = els.textOverlay.querySelector(`[data-id="${layer.id}"] .textBoxBody`);
    if (body) body.style.cursor = 'grab';
    updateBoxVisual(layer.id);
  }
}

function applyBackgroundImage(img, templateId = null) {
  const { width, height } = fitCanvasDimensions(img.naturalWidth, img.naturalHeight);
  setCanvasSize(width || DEFAULT_CANVAS, height || DEFAULT_CANVAS);
  state.background = img;
  state.selectedTemplateId = templateId;
  renderBackgroundOnly();
  renderTextOverlay();
  syncToolbar();
  updateTemplateSelection();
}

async function loadTemplate(src, templateId) {
  setTemplateStatus('Loading template...');
  try {
    const img = await loadImageElement(src);
    applyBackgroundImage(img, templateId);
    setTemplateStatus('');
  } catch (err) {
    setTemplateStatus(err instanceof Error ? err.message : 'Failed to load template.', true);
  }
}

function updateTemplateSelection() {
  for (const card of els.templateList.querySelectorAll('.templateCard')) {
    card.classList.toggle('selected', card.dataset.templateId === state.selectedTemplateId);
  }
}

function renderTemplateList() {
  els.templateList.innerHTML = '';

  for (const template of TEMPLATES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'templateCard';
    card.dataset.templateId = template.id;
    card.dataset.templateSrc = template.src;
    card.draggable = true;

    const img = document.createElement('img');
    img.className = 'templateThumb';
    img.src = template.src;
    img.alt = template.name;
    img.draggable = false;

    const label = document.createElement('span');
    label.className = 'templateName';
    label.textContent = template.name;

    card.append(img, label);
    card.addEventListener('click', () => loadTemplate(template.src, template.id));
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/template-src', template.src);
      e.dataTransfer.setData('text/template-id', template.id);
      e.dataTransfer.effectAllowed = 'copy';
    });

    els.templateList.appendChild(card);
  }
}

function setupCanvasDropZone() {
  els.canvasStage.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    els.canvasStage.classList.add('dragOver');
  });

  els.canvasStage.addEventListener('dragleave', (e) => {
    if (!els.canvasStage.contains(e.relatedTarget)) els.canvasStage.classList.remove('dragOver');
  });

  els.canvasStage.addEventListener('drop', async (e) => {
    e.preventDefault();
    els.canvasStage.classList.remove('dragOver');

    const templateSrc = e.dataTransfer.getData('text/template-src');
    const templateId = e.dataTransfer.getData('text/template-id');
    if (templateSrc) {
      await loadTemplate(templateSrc, templateId || null);
      return;
    }

    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) await loadImageFromFile(file);
  });
}

async function loadImageFromFile(file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  const img = await loadImageElement(dataUrl);
  applyBackgroundImage(img, null);
}

function exportPng() {
  if (!state.background) return;
  renderExportComposite();
  const link = document.createElement('a');
  link.download = 'meme.png';
  link.href = els.canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
  renderBackgroundOnly();
}

els.uploadButton.addEventListener('click', () => els.fileInput.click());

els.fileInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    await loadImageFromFile(file);
    setTemplateStatus('');
  } catch (err) {
    setTemplateStatus(err instanceof Error ? err.message : 'Failed to load image.', true);
  } finally {
    els.fileInput.value = '';
  }
});

els.addTextButton.addEventListener('click', addTextLayer);
els.deleteTextButton.addEventListener('click', deleteSelectedText);
els.downloadButton.addEventListener('click', exportPng);

els.textContent.addEventListener('input', () => {
  updateSelectedLayer({ text: els.textContent.value });
});

els.fontSize.addEventListener('input', () => {
  const fontSize = Number(els.fontSize.value);
  els.fontSizeValue.textContent = String(fontSize);
  updateSelectedLayer({ fontSize });
});

els.textWidth.addEventListener('input', () => {
  const width = Number(els.textWidth.value);
  els.textWidthValue.textContent = String(width);
  updateSelectedLayer({ width });
});

els.textColor.addEventListener('input', () => {
  updateSelectedLayer({ color: els.textColor.value });
});

els.canvasViewport.addEventListener('pointerdown', (e) => {
  if (e.target === els.canvas || e.target === els.canvasViewport || e.target === els.textOverlay) {
    state.selectedTextId = null;
    syncToolbar();
    renderTextOverlay();
  }
});

document.addEventListener('pointermove', onPointerMove);
document.addEventListener('pointerup', onPointerUp);
document.addEventListener('pointercancel', onPointerUp);

window.addEventListener('resize', () => {
  syncOverlaySize();
  renderTextOverlay();
});

renderTemplateList();
setupCanvasDropZone();
setCanvasSize(DEFAULT_CANVAS, DEFAULT_CANVAS);
renderBackgroundOnly();
syncToolbar();
