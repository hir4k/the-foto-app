import './styles.css';

type Screen = 'start' | 'editor';
type ShapeType = 'rectangle' | 'ellipse' | 'triangle';
type InteractionMode = 'idle' | 'dragging-shape' | 'resizing-shape';
type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se';

interface Shape {
  id: string;
  type: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
}

interface Frame {
  id: string;
  width: number;
  height: number;
  shapes: Shape[];
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  clickedInsideFrame: boolean;
  frameX: number;
  frameY: number;
}

interface InteractionState {
  mode: InteractionMode;
  activeShapeId: string | null;
  activeHandle: ResizeHandle | null;
  dragOffsetX: number;
  dragOffsetY: number;
  startShapeX: number;
  startShapeY: number;
  startShapeWidth: number;
  startShapeHeight: number;
}

interface AppState {
  screen: Screen;
  frame: Frame | null;
  selectedFrameId: string | null;
  lastSelectedFrameId: string | null;
  selectedShapeId: string | null;
  zoom: number;
  contextMenu: ContextMenuState;
  interaction: InteractionState;
}

interface Point {
  x: number;
  y: number;
}

interface ResizeHandlePoint {
  handle: ResizeHandle;
  x: number;
  y: number;
}

const GRID_SIZE = 50;
const GRID_MAJOR_EVERY = 5;
const MIN_SHAPE_SIZE = 10;
const HANDLE_SIZE_SCREEN = 10;

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Missing #app root element');
}

app.innerHTML = `
  <div class="h-screen w-screen bg-slate-100 text-slate-900">
    <section id="start-screen" class="flex h-full items-center justify-center p-6">
      <div class="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 class="text-2xl font-semibold">Foto Editor MVP</h1>
        <p class="mt-2 text-sm text-slate-600">Choose a frame size to start.</p>

        <div class="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            data-preset="1080x1080"
            class="rounded-lg border border-slate-300 px-4 py-3 text-left text-sm font-medium hover:bg-slate-50"
          >
            1080 x 1080
          </button>
          <button
            type="button"
            data-preset="1080x1920"
            class="rounded-lg border border-slate-300 px-4 py-3 text-left text-sm font-medium hover:bg-slate-50"
          >
            1080 x 1920
          </button>
          <button
            type="button"
            data-preset="1920x1080"
            class="rounded-lg border border-slate-300 px-4 py-3 text-left text-sm font-medium hover:bg-slate-50"
          >
            1920 x 1080
          </button>
          <button
            id="open-custom-modal"
            type="button"
            class="rounded-lg bg-slate-900 px-4 py-3 text-left text-sm font-medium text-white hover:bg-slate-700"
          >
            Custom Size
          </button>
        </div>
      </div>
    </section>

    <section id="editor-screen" class="hidden h-full flex-col">
      <header class="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
        <h2 class="text-sm font-semibold tracking-wide">Foto Editor MVP</h2>
        <button
          id="export-button"
          type="button"
          class="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500"
        >
          Export PNG
        </button>
      </header>

      <div id="canvas-wrapper" class="relative flex-1 overflow-hidden bg-slate-200">
        <canvas id="editor-canvas" class="block h-full w-full"></canvas>

        <div
          id="context-menu"
          class="absolute z-10 hidden min-w-40 rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          <button data-shape="rectangle" class="menu-item block w-full px-3 py-2 text-left text-sm hover:bg-slate-100">Rectangle</button>
          <button data-shape="ellipse" class="menu-item block w-full px-3 py-2 text-left text-sm hover:bg-slate-100">Ellipse</button>
          <button data-shape="triangle" class="menu-item block w-full px-3 py-2 text-left text-sm hover:bg-slate-100">Triangle</button>
        </div>
      </div>
    </section>

    <div id="custom-modal" class="fixed inset-0 hidden items-center justify-center bg-black/30 p-4">
      <div class="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <h3 class="text-lg font-semibold">Custom Frame Size</h3>

        <div class="mt-4 space-y-3">
          <label class="block text-sm">
            <span class="mb-1 block text-slate-600">Width</span>
            <input id="custom-width" type="number" min="1" class="w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500" />
          </label>

          <label class="block text-sm">
            <span class="mb-1 block text-slate-600">Height</span>
            <input id="custom-height" type="number" min="1" class="w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500" />
          </label>
        </div>

        <p id="custom-error" class="mt-3 hidden text-sm text-red-600"></p>

        <div class="mt-5 flex justify-end gap-2">
          <button id="custom-cancel" type="button" class="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">Cancel</button>
          <button id="custom-create" type="button" class="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500">Create</button>
        </div>
      </div>
    </div>
  </div>
`;

const state: AppState = {
  screen: 'start',
  frame: null,
  selectedFrameId: null,
  lastSelectedFrameId: null,
  selectedShapeId: null,
  zoom: 1,
  contextMenu: {
    visible: false,
    x: 0,
    y: 0,
    clickedInsideFrame: false,
    frameX: 0,
    frameY: 0,
  },
  interaction: {
    mode: 'idle',
    activeShapeId: null,
    activeHandle: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    startShapeX: 0,
    startShapeY: 0,
    startShapeWidth: 0,
    startShapeHeight: 0,
  },
};

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }

  return element;
}

const startScreen = requireElement<HTMLElement>('#start-screen');
const editorScreen = requireElement<HTMLElement>('#editor-screen');
const customModal = requireElement<HTMLElement>('#custom-modal');
const customWidthInput = requireElement<HTMLInputElement>('#custom-width');
const customHeightInput = requireElement<HTMLInputElement>('#custom-height');
const customError = requireElement<HTMLElement>('#custom-error');
const openCustomModalButton = requireElement<HTMLButtonElement>('#open-custom-modal');
const customCancelButton = requireElement<HTMLButtonElement>('#custom-cancel');
const customCreateButton = requireElement<HTMLButtonElement>('#custom-create');
const exportButton = requireElement<HTMLButtonElement>('#export-button');
const canvasWrapper = requireElement<HTMLElement>('#canvas-wrapper');
const canvas = requireElement<HTMLCanvasElement>('#editor-canvas');
const contextMenu = requireElement<HTMLElement>('#context-menu');
const menuItems = Array.from(document.querySelectorAll<HTMLButtonElement>('.menu-item'));

function requireCanvasContext(targetCanvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = targetCanvas.getContext('2d');

  if (!context) {
    throw new Error('Canvas 2D context not available');
  }

  return context;
}

const ctx = requireCanvasContext(canvas);

let idCounter = 1;

function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function resizeCanvasToWrapper(): void {
  const rect = canvasWrapper.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width));
  canvas.height = Math.max(1, Math.floor(rect.height));
}

function canvasToWorkspace(canvasX: number, canvasY: number): Point {
  return {
    x: (canvasX - canvas.width / 2) / state.zoom,
    y: (canvasY - canvas.height / 2) / state.zoom,
  };
}

function workspaceToCanvas(workspaceX: number, workspaceY: number): Point {
  return {
    x: canvas.width / 2 + workspaceX * state.zoom,
    y: canvas.height / 2 + workspaceY * state.zoom,
  };
}

function screenToWorkspace(clientX: number, clientY: number): Point {
  const rect = canvas.getBoundingClientRect();
  const canvasX = clientX - rect.left;
  const canvasY = clientY - rect.top;
  return canvasToWorkspace(canvasX, canvasY);
}

function getFrameBounds(): { x: number; y: number; width: number; height: number } | null {
  if (!state.frame) {
    return null;
  }

  return {
    x: -state.frame.width / 2,
    y: -state.frame.height / 2,
    width: state.frame.width,
    height: state.frame.height,
  };
}

function workspaceToFrame(workspaceX: number, workspaceY: number): Point | null {
  const frameBounds = getFrameBounds();

  if (!frameBounds) {
    return null;
  }

  return {
    x: workspaceX - frameBounds.x,
    y: workspaceY - frameBounds.y,
  };
}

function hitTestFrame(workspaceX: number, workspaceY: number): boolean {
  const frameBounds = getFrameBounds();

  if (!frameBounds) {
    return false;
  }

  return (
    workspaceX >= frameBounds.x &&
    workspaceX <= frameBounds.x + frameBounds.width &&
    workspaceY >= frameBounds.y &&
    workspaceY <= frameBounds.y + frameBounds.height
  );
}

function getShapeById(shapeId: string | null): Shape | null {
  if (!state.frame || !shapeId) {
    return null;
  }

  return state.frame.shapes.find((shape) => shape.id === shapeId) ?? null;
}

function getSelectedShape(): Shape | null {
  return getShapeById(state.selectedShapeId);
}

function getShapeAtPoint(frameX: number, frameY: number): Shape | null {
  if (!state.frame) {
    return null;
  }

  for (let i = state.frame.shapes.length - 1; i >= 0; i -= 1) {
    const shape = state.frame.shapes[i];

    if (
      frameX >= shape.x &&
      frameX <= shape.x + shape.width &&
      frameY >= shape.y &&
      frameY <= shape.y + shape.height
    ) {
      return shape;
    }
  }

  return null;
}

function getHandleSizeInWorkspace(): number {
  return HANDLE_SIZE_SCREEN / state.zoom;
}

function getResizeHandles(shape: Shape): ResizeHandlePoint[] {
  return [
    { handle: 'nw', x: shape.x, y: shape.y },
    { handle: 'ne', x: shape.x + shape.width, y: shape.y },
    { handle: 'sw', x: shape.x, y: shape.y + shape.height },
    { handle: 'se', x: shape.x + shape.width, y: shape.y + shape.height },
  ];
}

function getHandleAtPoint(shape: Shape, frameX: number, frameY: number): ResizeHandle | null {
  const size = getHandleSizeInWorkspace();
  const half = size / 2;

  for (const handlePoint of getResizeHandles(shape)) {
    if (
      frameX >= handlePoint.x - half &&
      frameX <= handlePoint.x + half &&
      frameY >= handlePoint.y - half &&
      frameY <= handlePoint.y + half
    ) {
      return handlePoint.handle;
    }
  }

  return null;
}

function getCursorForHandle(handle: ResizeHandle): string {
  if (handle === 'nw' || handle === 'se') {
    return 'nwse-resize';
  }

  return 'nesw-resize';
}

function setCanvasCursor(cursor: string): void {
  if (canvas.style.cursor !== cursor) {
    canvas.style.cursor = cursor;
  }
}

function drawShape(targetCtx: CanvasRenderingContext2D, shape: Shape, offsetX: number, offsetY: number): void {
  const x = offsetX + shape.x;
  const y = offsetY + shape.y;

  targetCtx.fillStyle = shape.fill;

  if (shape.type === 'rectangle') {
    targetCtx.fillRect(x, y, shape.width, shape.height);
    return;
  }

  if (shape.type === 'ellipse') {
    targetCtx.beginPath();
    targetCtx.ellipse(
      x + shape.width / 2,
      y + shape.height / 2,
      shape.width / 2,
      shape.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    targetCtx.fill();
    return;
  }

  targetCtx.beginPath();
  targetCtx.moveTo(x + shape.width / 2, y);
  targetCtx.lineTo(x + shape.width, y + shape.height);
  targetCtx.lineTo(x, y + shape.height);
  targetCtx.closePath();
  targetCtx.fill();
}

// Draw a mathematical grid aligned to workspace coordinates.
function drawWorkspaceGrid(): void {
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const topLeft = canvasToWorkspace(0, 0);
  const bottomRight = canvasToWorkspace(canvas.width, canvas.height);

  const minX = topLeft.x;
  const maxX = bottomRight.x;
  const minY = topLeft.y;
  const maxY = bottomRight.y;

  const firstX = Math.floor(minX / GRID_SIZE) * GRID_SIZE;
  const firstY = Math.floor(minY / GRID_SIZE) * GRID_SIZE;

  for (let x = firstX; x <= maxX + GRID_SIZE; x += GRID_SIZE) {
    const screen = workspaceToCanvas(x, 0);
    const gridIndex = Math.round(x / GRID_SIZE);
    const isMajor = gridIndex % GRID_MAJOR_EVERY === 0;

    ctx.strokeStyle = isMajor ? '#bdc7d6' : '#d5dde8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(screen.x) + 0.5, 0);
    ctx.lineTo(Math.round(screen.x) + 0.5, canvas.height);
    ctx.stroke();
  }

  for (let y = firstY; y <= maxY + GRID_SIZE; y += GRID_SIZE) {
    const screen = workspaceToCanvas(0, y);
    const gridIndex = Math.round(y / GRID_SIZE);
    const isMajor = gridIndex % GRID_MAJOR_EVERY === 0;

    ctx.strokeStyle = isMajor ? '#bdc7d6' : '#d5dde8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(screen.y) + 0.5);
    ctx.lineTo(canvas.width, Math.round(screen.y) + 0.5);
    ctx.stroke();
  }
}

function drawSelectionOverlay(shape: Shape, frameBounds: { x: number; y: number; width: number; height: number }): void {
  const shapeX = frameBounds.x + shape.x;
  const shapeY = frameBounds.y + shape.y;
  const handleSize = getHandleSizeInWorkspace();
  const half = handleSize / 2;

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2 / state.zoom;
  ctx.strokeRect(shapeX, shapeY, shape.width, shape.height);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1 / state.zoom;

  for (const handlePoint of getResizeHandles(shape)) {
    const x = frameBounds.x + handlePoint.x - half;
    const y = frameBounds.y + handlePoint.y - half;

    ctx.fillRect(x, y, handleSize, handleSize);
    ctx.strokeRect(x, y, handleSize, handleSize);
  }
}

function render(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorkspaceGrid();

  if (!state.frame) {
    return;
  }

  const frameBounds = getFrameBounds();

  if (!frameBounds) {
    return;
  }

  ctx.save();

  // Keep workspace drawing centered and scaled.
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(state.zoom, state.zoom);

  // Draw frame/artboard.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(frameBounds.x, frameBounds.y, frameBounds.width, frameBounds.height);

  // Draw shapes with clipping so overflow is hidden.
  ctx.save();
  ctx.beginPath();
  ctx.rect(frameBounds.x, frameBounds.y, frameBounds.width, frameBounds.height);
  ctx.clip();

  for (const shape of state.frame.shapes) {
    drawShape(ctx, shape, frameBounds.x, frameBounds.y);
  }

  const selectedShape = getSelectedShape();
  if (selectedShape) {
    drawSelectionOverlay(selectedShape, frameBounds);
  }

  ctx.restore();

  // Show frame selection.
  if (state.selectedFrameId === state.frame.id) {
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2 / state.zoom;
    ctx.strokeRect(frameBounds.x, frameBounds.y, frameBounds.width, frameBounds.height);
  }

  ctx.restore();
}

function updateScreenVisibility(): void {
  if (state.screen === 'start') {
    startScreen.classList.remove('hidden');
    editorScreen.classList.add('hidden');
    editorScreen.classList.remove('flex');
    return;
  }

  startScreen.classList.add('hidden');
  editorScreen.classList.remove('hidden');
  editorScreen.classList.add('flex');
}

function showCustomModal(): void {
  customModal.classList.remove('hidden');
  customModal.classList.add('flex');
  customError.classList.add('hidden');
  customError.textContent = '';
  customWidthInput.focus();
}

function hideCustomModal(): void {
  customModal.classList.add('hidden');
  customModal.classList.remove('flex');
}

function showCustomError(message: string): void {
  customError.textContent = message;
  customError.classList.remove('hidden');
}

function hideContextMenu(): void {
  state.contextMenu.visible = false;
  contextMenu.classList.add('hidden');
}

function showContextMenu(clientX: number, clientY: number): void {
  const wrapperRect = canvasWrapper.getBoundingClientRect();
  const menuWidth = 170;
  const menuHeight = 110;
  const margin = 8;

  const rawX = clientX - wrapperRect.left;
  const rawY = clientY - wrapperRect.top;

  const x = clamp(rawX, margin, wrapperRect.width - menuWidth - margin);
  const y = clamp(rawY, margin, wrapperRect.height - menuHeight - margin);

  state.contextMenu.x = x;
  state.contextMenu.y = y;
  state.contextMenu.visible = true;

  contextMenu.style.left = `${x}px`;
  contextMenu.style.top = `${y}px`;
  contextMenu.classList.remove('hidden');
}

function clearInteraction(): void {
  state.interaction.mode = 'idle';
  state.interaction.activeShapeId = null;
  state.interaction.activeHandle = null;
  state.interaction.dragOffsetX = 0;
  state.interaction.dragOffsetY = 0;
}

function startShapeDrag(shape: Shape, frameX: number, frameY: number): void {
  state.interaction.mode = 'dragging-shape';
  state.interaction.activeShapeId = shape.id;
  state.interaction.activeHandle = null;
  state.interaction.dragOffsetX = frameX - shape.x;
  state.interaction.dragOffsetY = frameY - shape.y;
}

function startShapeResize(shape: Shape, handle: ResizeHandle): void {
  state.interaction.mode = 'resizing-shape';
  state.interaction.activeShapeId = shape.id;
  state.interaction.activeHandle = handle;
  state.interaction.startShapeX = shape.x;
  state.interaction.startShapeY = shape.y;
  state.interaction.startShapeWidth = shape.width;
  state.interaction.startShapeHeight = shape.height;
}

function resizeShapeWithHandle(shape: Shape, handle: ResizeHandle, frameX: number, frameY: number): void {
  const startLeft = state.interaction.startShapeX;
  const startTop = state.interaction.startShapeY;
  const startRight = startLeft + state.interaction.startShapeWidth;
  const startBottom = startTop + state.interaction.startShapeHeight;

  let left = startLeft;
  let right = startRight;
  let top = startTop;
  let bottom = startBottom;

  if (handle === 'nw') {
    left = frameX;
    top = frameY;
  } else if (handle === 'ne') {
    right = frameX;
    top = frameY;
  } else if (handle === 'sw') {
    left = frameX;
    bottom = frameY;
  } else {
    right = frameX;
    bottom = frameY;
  }

  if (right - left < MIN_SHAPE_SIZE) {
    if (handle === 'nw' || handle === 'sw') {
      left = right - MIN_SHAPE_SIZE;
    } else {
      right = left + MIN_SHAPE_SIZE;
    }
  }

  if (bottom - top < MIN_SHAPE_SIZE) {
    if (handle === 'nw' || handle === 'ne') {
      top = bottom - MIN_SHAPE_SIZE;
    } else {
      bottom = top + MIN_SHAPE_SIZE;
    }
  }

  shape.x = left;
  shape.y = top;
  shape.width = right - left;
  shape.height = bottom - top;
}

function deleteSelectedShape(): void {
  if (!state.frame || !state.selectedShapeId) {
    return;
  }

  const index = state.frame.shapes.findIndex((shape) => shape.id === state.selectedShapeId);

  if (index === -1) {
    return;
  }

  state.frame.shapes.splice(index, 1);
  state.selectedShapeId = null;
  clearInteraction();
  render();
}

function createFrame(width: number, height: number): void {
  const frame: Frame = {
    id: createId('frame'),
    width,
    height,
    shapes: [],
  };

  state.frame = frame;
  state.selectedFrameId = frame.id;
  state.lastSelectedFrameId = frame.id;
  state.selectedShapeId = null;
  state.zoom = 1;
  state.screen = 'editor';

  clearInteraction();
  updateScreenVisibility();
  resizeCanvasToWrapper();
  hideContextMenu();
  setCanvasCursor('default');
  render();
}

function parseCustomValue(rawValue: string): number | null {
  const value = Number(rawValue);

  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }

  return Math.round(value);
}

function getTargetFrameForInsertion(): Frame | null {
  if (!state.frame) {
    return null;
  }

  if (state.selectedFrameId === state.frame.id) {
    return state.frame;
  }

  if (state.lastSelectedFrameId === state.frame.id) {
    return state.frame;
  }

  return null;
}

function addShapeFromMenu(shapeType: ShapeType): void {
  if (!state.contextMenu.clickedInsideFrame) {
    hideContextMenu();
    return;
  }

  const frame = getTargetFrameForInsertion();

  if (!frame) {
    hideContextMenu();
    window.alert('No valid frame available for shape insertion.');
    return;
  }

  const defaultSizes: Record<ShapeType, { width: number; height: number }> = {
    rectangle: { width: 180, height: 120 },
    ellipse: { width: 160, height: 110 },
    triangle: { width: 170, height: 140 },
  };

  const size = defaultSizes[shapeType];

  const shape: Shape = {
    id: createId('shape'),
    type: shapeType,
    x: state.contextMenu.frameX - size.width / 2,
    y: state.contextMenu.frameY - size.height / 2,
    width: size.width,
    height: size.height,
    fill: '#0ea5e9',
  };

  frame.shapes.push(shape);
  state.selectedFrameId = frame.id;
  state.lastSelectedFrameId = frame.id;
  state.selectedShapeId = shape.id;

  hideContextMenu();
  render();
}

function exportSelectedFrameAsPng(): void {
  const frame = state.frame;

  if (!frame || state.selectedFrameId !== frame.id) {
    window.alert('Select a frame first before exporting.');
    return;
  }

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = frame.width;
  exportCanvas.height = frame.height;

  const exportCtx = exportCanvas.getContext('2d');

  if (!exportCtx) {
    return;
  }

  exportCtx.fillStyle = '#ffffff';
  exportCtx.fillRect(0, 0, frame.width, frame.height);

  exportCtx.save();
  exportCtx.beginPath();
  exportCtx.rect(0, 0, frame.width, frame.height);
  exportCtx.clip();

  for (const shape of frame.shapes) {
    drawShape(exportCtx, shape, 0, 0);
  }

  exportCtx.restore();

  exportCanvas.toBlob((blob) => {
    if (!blob) {
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'frame-export.png';
    link.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

function updateCursorFromPoint(workspacePoint: Point): void {
  if (!state.frame || state.interaction.mode !== 'idle') {
    return;
  }

  if (!hitTestFrame(workspacePoint.x, workspacePoint.y)) {
    setCanvasCursor('default');
    return;
  }

  const framePoint = workspaceToFrame(workspacePoint.x, workspacePoint.y);

  if (!framePoint) {
    setCanvasCursor('default');
    return;
  }

  const selectedShape = getSelectedShape();
  if (selectedShape) {
    const handle = getHandleAtPoint(selectedShape, framePoint.x, framePoint.y);
    if (handle) {
      setCanvasCursor(getCursorForHandle(handle));
      return;
    }
  }

  const hoveredShape = getShapeAtPoint(framePoint.x, framePoint.y);
  if (hoveredShape) {
    setCanvasCursor('move');
    return;
  }

  setCanvasCursor('default');
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
  button.addEventListener('click', () => {
    const rawPreset = button.dataset.preset;

    if (!rawPreset) {
      return;
    }

    const [widthText, heightText] = rawPreset.split('x');
    const width = Number(widthText);
    const height = Number(heightText);

    createFrame(width, height);
  });
}

openCustomModalButton.addEventListener('click', () => {
  showCustomModal();
});

customCancelButton.addEventListener('click', () => {
  hideCustomModal();
});

customCreateButton.addEventListener('click', () => {
  const width = parseCustomValue(customWidthInput.value);
  const height = parseCustomValue(customHeightInput.value);

  if (!width || !height) {
    showCustomError('Width and height must be positive numbers.');
    return;
  }

  hideCustomModal();
  createFrame(width, height);
});

customModal.addEventListener('click', (event) => {
  if (event.target === customModal) {
    hideCustomModal();
  }
});

canvas.addEventListener(
  'wheel',
  (event) => {
    if (state.screen !== 'editor') {
      return;
    }

    event.preventDefault();

    const zoomFactor = event.deltaY < 0 ? 1.1 : 0.9;
    state.zoom = clamp(state.zoom * zoomFactor, 0.2, 4);

    render();
  },
  { passive: false },
);

canvas.addEventListener('pointerdown', (event) => {
  if (state.screen !== 'editor' || event.button !== 0) {
    return;
  }

  hideContextMenu();

  const workspacePoint = screenToWorkspace(event.clientX, event.clientY);
  const framePoint = workspaceToFrame(workspacePoint.x, workspacePoint.y);
  const clickedInsideFrame = hitTestFrame(workspacePoint.x, workspacePoint.y);

  if (!clickedInsideFrame || !state.frame || !framePoint) {
    state.selectedShapeId = null;
    state.selectedFrameId = null;
    clearInteraction();
    setCanvasCursor('default');
    render();
    return;
  }

  state.selectedFrameId = state.frame.id;
  state.lastSelectedFrameId = state.frame.id;

  const selectedShape = getSelectedShape();
  if (selectedShape) {
    const handle = getHandleAtPoint(selectedShape, framePoint.x, framePoint.y);

    if (handle) {
      startShapeResize(selectedShape, handle);
      setCanvasCursor(getCursorForHandle(handle));
      event.preventDefault();
      render();
      return;
    }
  }

  const clickedShape = getShapeAtPoint(framePoint.x, framePoint.y);

  if (clickedShape) {
    state.selectedShapeId = clickedShape.id;
    startShapeDrag(clickedShape, framePoint.x, framePoint.y);
    setCanvasCursor('move');
    event.preventDefault();
    render();
    return;
  }

  state.selectedShapeId = null;
  clearInteraction();
  setCanvasCursor('default');
  render();
});

window.addEventListener('pointermove', (event) => {
  if (state.screen !== 'editor') {
    return;
  }

  const workspacePoint = screenToWorkspace(event.clientX, event.clientY);
  const framePoint = workspaceToFrame(workspacePoint.x, workspacePoint.y);

  if (state.interaction.mode === 'dragging-shape') {
    const shape = getShapeById(state.interaction.activeShapeId);

    if (!shape || !framePoint) {
      return;
    }

    shape.x = framePoint.x - state.interaction.dragOffsetX;
    shape.y = framePoint.y - state.interaction.dragOffsetY;
    setCanvasCursor('move');
    render();
    return;
  }

  if (state.interaction.mode === 'resizing-shape') {
    const shape = getShapeById(state.interaction.activeShapeId);
    const handle = state.interaction.activeHandle;

    if (!shape || !handle || !framePoint) {
      return;
    }

    resizeShapeWithHandle(shape, handle, framePoint.x, framePoint.y);
    setCanvasCursor(getCursorForHandle(handle));
    render();
    return;
  }

  updateCursorFromPoint(workspacePoint);
});

window.addEventListener('pointerup', () => {
  if (state.interaction.mode === 'idle') {
    return;
  }

  clearInteraction();
});

canvas.addEventListener('contextmenu', (event) => {
  if (state.screen !== 'editor') {
    return;
  }

  event.preventDefault();

  const workspacePoint = screenToWorkspace(event.clientX, event.clientY);
  const clickedInsideFrame = hitTestFrame(workspacePoint.x, workspacePoint.y);
  const framePoint = workspaceToFrame(workspacePoint.x, workspacePoint.y);

  state.contextMenu.clickedInsideFrame = clickedInsideFrame;

  if (framePoint) {
    state.contextMenu.frameX = framePoint.x;
    state.contextMenu.frameY = framePoint.y;
  }

  showContextMenu(event.clientX, event.clientY);
});

for (const item of menuItems) {
  item.addEventListener('click', () => {
    const shape = item.dataset.shape as ShapeType | undefined;

    if (!shape) {
      return;
    }

    addShapeFromMenu(shape);
  });
}

document.addEventListener('keydown', (event) => {
  if (state.screen !== 'editor') {
    return;
  }

  const target = event.target as Element | null;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return;
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault();
    deleteSelectedShape();
  }
});

document.addEventListener('click', (event) => {
  if (!state.contextMenu.visible) {
    return;
  }

  const target = event.target as Node;

  if (contextMenu.contains(target)) {
    return;
  }

  hideContextMenu();
});

exportButton.addEventListener('click', () => {
  exportSelectedFrameAsPng();
});

window.addEventListener('resize', () => {
  if (state.screen !== 'editor') {
    return;
  }

  resizeCanvasToWrapper();
  render();
});

updateScreenVisibility();
