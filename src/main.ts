import './styles.css';

type Screen = 'start' | 'editor';
type ShapeType = 'rectangle' | 'ellipse' | 'triangle' | 'text';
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
  opacity: number;
  text?: string;
  fontSize?: number;
  fontScale?: number;
  fontFamily?: string;
  lineHeight?: number;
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
  colorPickerVisible: boolean;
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

const icons = {
  app: `
    <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5"></rect>
      <path d="M8 3.5v4M16 3.5v4M3.5 15.5h17"></path>
      <circle cx="8.5" cy="11" r="1"></circle>
      <path d="M20.5 14l-4.7-4.4a1 1 0 0 0-1.4 0L9.5 14"></path>
    </svg>
  `,
  square: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <rect x="5" y="5" width="14" height="14" rx="2"></rect>
    </svg>
  `,
  portrait: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <rect x="7" y="3.5" width="10" height="17" rx="2"></rect>
    </svg>
  `,
  landscape: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <rect x="3.5" y="7" width="17" height="10" rx="2"></rect>
    </svg>
  `,
  plus: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2">
      <path d="M12 5v14M5 12h14"></path>
    </svg>
  `,
  export: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <path d="M12 3v11"></path>
      <path d="m8.5 10.5 3.5 3.5 3.5-3.5"></path>
      <path d="M4.5 15.5v3A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-3"></path>
    </svg>
  `,
  color: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <circle cx="12" cy="8.5" r="4.5"></circle>
      <path d="M5 15.5a7 7 0 0 1 14 0"></path>
    </svg>
  `,
  eyedropper: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <path d="m8 16.5-3.5 3.5"></path>
      <path d="m14.2 4.2 5.6 5.6a1.5 1.5 0 0 1 0 2.1l-1.3 1.3a1.5 1.5 0 0 1-2.1 0l-5.6-5.6a1.5 1.5 0 0 1 0-2.1l1.3-1.3a1.5 1.5 0 0 1 2.1 0Z"></path>
      <path d="m7.8 12.2 4 4"></path>
    </svg>
  `,
  text: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <path d="M5 6h14M12 6v12M8.5 18h7"></path>
    </svg>
  `,
  rectangle: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <rect x="4" y="7" width="16" height="10" rx="2"></rect>
    </svg>
  `,
  ellipse: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <ellipse cx="12" cy="12" rx="8" ry="5.5"></ellipse>
    </svg>
  `,
  triangle: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <path d="M12 5 20 19H4Z"></path>
    </svg>
  `,
  ruler: `
    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <path d="M3.5 8.5 8.5 3.5a2 2 0 0 1 2.8 0l9.2 9.2a2 2 0 0 1 0 2.8l-5 5a2 2 0 0 1-2.8 0L3.5 11.3a2 2 0 0 1 0-2.8Z"></path>
      <path d="m9 7 8 8M7 9l2-2M11 13l2-2M15 17l2-2"></path>
    </svg>
  `,
};

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Missing #app root element');
}

app.innerHTML = `
  <div class="h-screen w-screen bg-slate-950 text-slate-100">
    <section id="start-screen" class="flex h-full items-center justify-center bg-[radial-gradient(circle_at_top,_#162032_0%,_#020617_58%)] p-6">
      <div class="w-full max-w-5xl rounded-3xl border border-slate-700/70 bg-slate-900/80 p-7 shadow-2xl backdrop-blur-xl sm:p-10">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 text-sky-300">
              ${icons.app}
              <span class="text-xs uppercase tracking-[0.28em] text-slate-400">Design Editor</span>
            </div>
            <h1 class="mt-2 text-3xl font-semibold tracking-tight text-slate-100">Foto</h1>
            <p class="mt-2 max-w-xl text-sm text-slate-400">Pick a canvas format to begin. Each preset shows a live aspect preview.</p>
          </div>
          <div class="rounded-full border border-slate-700 bg-slate-950/70 px-4 py-2 text-xs text-slate-400">Canvas-first workflow</div>
        </div>

        <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            data-preset="1080x1080"
            class="group rounded-2xl border border-slate-700 bg-slate-900/60 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400/70 hover:bg-slate-800/90"
          >
            <div class="flex h-32 items-center justify-center rounded-xl bg-slate-950/80">
              <div class="h-20 w-20 rounded-lg border-2 border-dashed border-slate-500/90 transition group-hover:border-sky-300"></div>
            </div>
            <div class="mt-4 flex items-center gap-2 text-sm font-medium text-slate-100">
              ${icons.square}
              Square Post
            </div>
            <p class="mt-1 text-xs text-slate-400">1080 x 1080 • 1:1</p>
          </button>

          <button
            type="button"
            data-preset="1080x1920"
            class="group rounded-2xl border border-slate-700 bg-slate-900/60 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400/70 hover:bg-slate-800/90"
          >
            <div class="flex h-32 items-center justify-center rounded-xl bg-slate-950/80">
              <div class="h-24 w-14 rounded-lg border-2 border-dashed border-slate-500/90 transition group-hover:border-sky-300"></div>
            </div>
            <div class="mt-4 flex items-center gap-2 text-sm font-medium text-slate-100">
              ${icons.portrait}
              Story
            </div>
            <p class="mt-1 text-xs text-slate-400">1080 x 1920 • 9:16</p>
          </button>

          <button
            type="button"
            data-preset="1920x1080"
            class="group rounded-2xl border border-slate-700 bg-slate-900/60 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400/70 hover:bg-slate-800/90"
          >
            <div class="flex h-32 items-center justify-center rounded-xl bg-slate-950/80">
              <div class="h-14 w-24 rounded-lg border-2 border-dashed border-slate-500/90 transition group-hover:border-sky-300"></div>
            </div>
            <div class="mt-4 flex items-center gap-2 text-sm font-medium text-slate-100">
              ${icons.landscape}
              Landscape
            </div>
            <p class="mt-1 text-xs text-slate-400">1920 x 1080 • 16:9</p>
          </button>

          <button
            id="open-custom-modal"
            type="button"
            class="group rounded-2xl border border-sky-600/50 bg-sky-900/20 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-800/25"
          >
            <div class="flex h-32 items-center justify-center rounded-xl border border-dashed border-sky-500/50 bg-slate-950/70">
              <div class="flex items-center gap-2 text-sm font-medium text-sky-300">
                ${icons.plus}
                Custom
              </div>
            </div>
            <div class="mt-4 flex items-center gap-2 text-sm font-medium text-slate-100">
              ${icons.ruler}
              Custom Size
            </div>
            <p class="mt-1 text-xs text-slate-400">Choose your own width and height</p>
          </button>
        </div>
      </div>
    </section>

    <section id="editor-screen" class="relative hidden h-full flex-col bg-slate-950">
      <header class="flex h-14 items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4">
        <h2 class="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-100">
          <span class="text-sky-300">${icons.app}</span>
          Foto
        </h2>
        <div class="flex items-center gap-2">
          <button
            id="shape-color-button"
            type="button"
            class="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 transition hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            ${icons.color}
            <span id="shape-color-swatch" class="h-4 w-4 rounded-[4px] border border-slate-500 bg-slate-700"></span>
            <span class="text-xs">Color</span>
          </button>
          <button
            id="export-button"
            type="button"
            class="inline-flex items-center gap-2 rounded-md border border-sky-500/50 bg-sky-600/90 px-3 py-2 text-sm font-medium text-white transition hover:bg-sky-500"
          >
            ${icons.export}
            Export PNG
          </button>
        </div>
      </header>

      <div id="color-picker-popover" class="absolute right-[22.5rem] top-16 z-20 hidden w-80 rounded-xl border border-slate-700 bg-slate-900/95 p-4 shadow-2xl backdrop-blur">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">Node Color</h3>
          <span id="opacity-value" class="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-300">100%</span>
        </div>

        <div class="mt-3">
          <label class="text-xs uppercase tracking-[0.15em] text-slate-400">Custom Color</label>
          <div class="mt-2 flex items-center gap-2">
            <input id="shape-color-input" type="color" class="h-10 w-16 cursor-pointer rounded-md border border-slate-700 bg-slate-950 p-1" />
            <input id="shape-color-hex" type="text" maxlength="7" class="flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500" />
            <button id="eyedropper-button" type="button" class="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-slate-200 transition hover:bg-slate-800">
              ${icons.eyedropper}
              Eye
            </button>
          </div>
        </div>

        <div class="mt-3 grid grid-cols-8 gap-2">
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#22D3EE" style="background:#22D3EE"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#0EA5E9" style="background:#0EA5E9"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#6366F1" style="background:#6366F1"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#A855F7" style="background:#A855F7"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#EC4899" style="background:#EC4899"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#EF4444" style="background:#EF4444"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#F59E0B" style="background:#F59E0B"></button>
          <button type="button" class="color-preset h-6 w-6 rounded border border-slate-600" data-color="#84CC16" style="background:#84CC16"></button>
        </div>

        <div class="mt-4">
          <label class="text-xs uppercase tracking-[0.15em] text-slate-400">Opacity</label>
          <div class="mt-2 flex items-center gap-2">
            <button id="opacity-decrease" type="button" class="h-8 w-8 rounded-md border border-slate-700 bg-slate-900 text-sm text-slate-100 transition hover:bg-slate-800">-</button>
            <input id="opacity-slider" type="range" min="0" max="100" value="100" class="h-2 w-full cursor-pointer accent-sky-400" />
            <button id="opacity-increase" type="button" class="h-8 w-8 rounded-md border border-slate-700 bg-slate-900 text-sm text-slate-100 transition hover:bg-slate-800">+</button>
          </div>
        </div>
      </div>

      <div id="text-settings-popover" class="absolute right-4 top-16 z-20 hidden w-80 rounded-xl border border-slate-700 bg-slate-900/95 p-4 shadow-2xl backdrop-blur">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">Text Settings</h3>
          <span class="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-300">Figma-style</span>
        </div>

        <div class="mt-3">
          <label class="text-xs uppercase tracking-[0.15em] text-slate-400">Content</label>
          <textarea id="text-content-input" rows="4" class="mt-2 w-full resize-none rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"></textarea>
        </div>

        <div class="mt-3 grid grid-cols-2 gap-3">
          <label class="text-xs uppercase tracking-[0.15em] text-slate-400">
            Font Size
            <input id="text-font-size-input" type="number" min="8" max="300" class="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500" />
          </label>
          <label class="text-xs uppercase tracking-[0.15em] text-slate-400">
            Text Color
            <input id="text-color-input" type="color" class="mt-2 h-10 w-full cursor-pointer rounded-md border border-slate-700 bg-slate-950 p-1" />
          </label>
        </div>

        <div class="mt-4">
          <div class="flex items-center justify-between text-xs uppercase tracking-[0.15em] text-slate-400">
            <span>Scale</span>
            <span id="text-scale-value">100%</span>
          </div>
          <input id="text-scale-slider" type="range" min="30" max="300" value="100" class="mt-2 h-2 w-full cursor-pointer accent-sky-400" />
        </div>

        <div class="mt-4">
          <div class="flex items-center justify-between text-xs uppercase tracking-[0.15em] text-slate-400">
            <span>Opacity</span>
            <span id="text-opacity-value">100%</span>
          </div>
          <input id="text-opacity-slider" type="range" min="0" max="100" value="100" class="mt-2 h-2 w-full cursor-pointer accent-sky-400" />
        </div>
      </div>

      <div id="canvas-wrapper" class="relative flex-1 overflow-hidden bg-slate-950">
        <canvas id="editor-canvas" class="block h-full w-full"></canvas>

        <div
          id="context-menu"
          class="absolute z-10 hidden min-w-44 rounded-lg border border-slate-700 bg-slate-900/95 py-1 text-slate-100 shadow-xl backdrop-blur"
        >
          <button data-shape="rectangle" class="menu-item flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-800">${icons.rectangle}Rectangle</button>
          <button data-shape="ellipse" class="menu-item flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-800">${icons.ellipse}Ellipse</button>
          <button data-shape="triangle" class="menu-item flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-800">${icons.triangle}Triangle</button>
          <button data-shape="text" class="menu-item flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-800">${icons.text}Text</button>
        </div>
      </div>
    </section>

    <div id="custom-modal" class="fixed inset-0 hidden items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div class="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <h3 class="flex items-center gap-2 text-lg font-semibold text-slate-100">
          ${icons.ruler}
          Custom Frame Size
        </h3>

        <div class="mt-4 space-y-3">
          <label class="block text-sm">
            <span class="mb-1 block text-slate-400">Width</span>
            <input id="custom-width" type="number" min="1" class="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-500" />
          </label>

          <label class="block text-sm">
            <span class="mb-1 block text-slate-400">Height</span>
            <input id="custom-height" type="number" min="1" class="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-500" />
          </label>
        </div>

        <p id="custom-error" class="mt-3 hidden text-sm text-rose-400"></p>

        <div class="mt-5 flex justify-end gap-2">
          <button id="custom-cancel" type="button" class="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 transition hover:bg-slate-800">Cancel</button>
          <button id="custom-create" type="button" class="inline-flex items-center gap-2 rounded-md border border-sky-500/40 bg-sky-600/90 px-3 py-2 text-sm font-medium text-white transition hover:bg-sky-500">
            ${icons.plus}
            Create
          </button>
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
  colorPickerVisible: false,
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
const shapeColorButton = requireElement<HTMLButtonElement>('#shape-color-button');
const shapeColorSwatch = requireElement<HTMLElement>('#shape-color-swatch');
const colorPickerPopover = requireElement<HTMLElement>('#color-picker-popover');
const shapeColorInput = requireElement<HTMLInputElement>('#shape-color-input');
const shapeColorHexInput = requireElement<HTMLInputElement>('#shape-color-hex');
const eyedropperButton = requireElement<HTMLButtonElement>('#eyedropper-button');
const opacitySlider = requireElement<HTMLInputElement>('#opacity-slider');
const opacityDecreaseButton = requireElement<HTMLButtonElement>('#opacity-decrease');
const opacityIncreaseButton = requireElement<HTMLButtonElement>('#opacity-increase');
const opacityValue = requireElement<HTMLElement>('#opacity-value');
const textSettingsPopover = requireElement<HTMLElement>('#text-settings-popover');
const textContentInput = requireElement<HTMLTextAreaElement>('#text-content-input');
const textFontSizeInput = requireElement<HTMLInputElement>('#text-font-size-input');
const textColorInput = requireElement<HTMLInputElement>('#text-color-input');
const textScaleSlider = requireElement<HTMLInputElement>('#text-scale-slider');
const textScaleValue = requireElement<HTMLElement>('#text-scale-value');
const textOpacitySlider = requireElement<HTMLInputElement>('#text-opacity-slider');
const textOpacityValue = requireElement<HTMLElement>('#text-opacity-value');
const canvasWrapper = requireElement<HTMLElement>('#canvas-wrapper');
const canvas = requireElement<HTMLCanvasElement>('#editor-canvas');
const contextMenu = requireElement<HTMLElement>('#context-menu');
const menuItems = Array.from(document.querySelectorAll<HTMLButtonElement>('.menu-item'));
const colorPresetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.color-preset'));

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

function normalizeHexColor(value: string): string | null {
  const raw = value.trim().replace('#', '');

  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    const expanded = raw
      .split('')
      .map((part) => `${part}${part}`)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }

  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }

  return null;
}

function hexToRgb(hexColor: string): { r: number; g: number; b: number } | null {
  const hex = normalizeHexColor(hexColor);

  if (!hex) {
    return null;
  }

  const value = hex.replace('#', '');

  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function colorWithOpacity(hexColor: string, opacity: number): string {
  const rgb = hexToRgb(hexColor);

  if (!rgb) {
    return hexColor;
  }

  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(opacity, 0, 1)})`;
}

function getSelectedTextShape(): Shape | null {
  const shape = getSelectedShape();

  if (!shape || shape.type !== 'text') {
    return null;
  }

  return shape;
}

function getTextContent(shape: Shape): string {
  return shape.text ?? 'Add your text';
}

function getTextFontFamily(shape: Shape): string {
  return shape.fontFamily ?? '"Space Grotesk", sans-serif';
}

function getTextScale(shape: Shape): number {
  return clamp(shape.fontScale ?? 1, 0.3, 3);
}

function getTextFontSize(shape: Shape): number {
  return clamp(shape.fontSize ?? 48, 8, 300);
}

function getTextLineHeight(shape: Shape): number {
  return clamp(shape.lineHeight ?? 1.25, 1, 2);
}

function getTextFontString(shape: Shape): string {
  const px = getTextFontSize(shape) * getTextScale(shape);
  return `${px}px ${getTextFontFamily(shape)}`;
}

function wrapTextLines(targetCtx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  const widthLimit = Math.max(maxWidth, 8);
  const paragraphs = text.replace(/\r/g, '').split('\n');

  for (const paragraph of paragraphs) {
    const words = paragraph.split(' ');

    if (words.length === 0 || (words.length === 1 && words[0] === '')) {
      lines.push('');
      continue;
    }

    let currentLine = words[0];

    for (let i = 1; i < words.length; i += 1) {
      const nextCandidate = `${currentLine} ${words[i]}`.trim();

      if (targetCtx.measureText(nextCandidate).width <= widthLimit) {
        currentLine = nextCandidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }

    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [''];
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

  targetCtx.save();
  targetCtx.globalAlpha = clamp(shape.opacity, 0, 1);
  targetCtx.fillStyle = shape.fill;

  if (shape.type === 'rectangle') {
    targetCtx.fillRect(x, y, shape.width, shape.height);
    targetCtx.restore();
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
    targetCtx.restore();
    return;
  }

  if (shape.type === 'text') {
    targetCtx.font = getTextFontString(shape);
    targetCtx.textBaseline = 'top';
    targetCtx.textAlign = 'left';

    const textPadding = 2;
    const maxWidth = shape.width - textPadding * 2;
    const lineHeight = getTextFontSize(shape) * getTextScale(shape) * getTextLineHeight(shape);
    const lines = wrapTextLines(targetCtx, getTextContent(shape), maxWidth);

    let currentY = y + textPadding;
    const maxY = y + shape.height;

    for (const line of lines) {
      if (currentY + lineHeight > maxY) {
        break;
      }

      targetCtx.fillText(line, x + textPadding, currentY);
      currentY += lineHeight;
    }

    targetCtx.restore();
    return;
  }

  targetCtx.beginPath();
  targetCtx.moveTo(x + shape.width / 2, y);
  targetCtx.lineTo(x + shape.width, y + shape.height);
  targetCtx.lineTo(x, y + shape.height);
  targetCtx.closePath();
  targetCtx.fill();
  targetCtx.restore();
}

// Draw a mathematical grid aligned to workspace coordinates.
function drawWorkspaceGrid(): void {
  ctx.fillStyle = '#0b0f17';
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

    ctx.strokeStyle = isMajor ? '#2a3448' : '#1a2231';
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

    ctx.strokeStyle = isMajor ? '#2a3448' : '#1a2231';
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

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2 / state.zoom;
  ctx.strokeRect(shapeX, shapeY, shape.width, shape.height);

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#7dd3fc';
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
  syncColorControlsWithSelectedShape();
  syncTextSettingsWithSelectedShape();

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
    ctx.strokeStyle = '#38bdf8';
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
  const menuHeight = 150;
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

function setColorPickerVisible(visible: boolean): void {
  state.colorPickerVisible = visible;

  if (visible) {
    colorPickerPopover.classList.remove('hidden');
    return;
  }

  colorPickerPopover.classList.add('hidden');
}

function syncColorControlsWithSelectedShape(): void {
  const selectedShape = getSelectedShape();

  if (!selectedShape) {
    shapeColorButton.disabled = true;
    shapeColorSwatch.style.backgroundColor = '#334155';
    shapeColorInput.value = '#334155';
    shapeColorHexInput.value = '#334155';
    opacitySlider.value = '100';
    opacityValue.textContent = '100%';
    setColorPickerVisible(false);
    return;
  }

  const color = normalizeHexColor(selectedShape.fill) ?? '#22D3EE';
  const opacityPercent = Math.round(clamp(selectedShape.opacity, 0, 1) * 100);

  shapeColorButton.disabled = false;
  shapeColorSwatch.style.backgroundColor = colorWithOpacity(color, selectedShape.opacity);
  shapeColorInput.value = color;
  shapeColorHexInput.value = color;
  opacitySlider.value = String(opacityPercent);
  opacityValue.textContent = `${opacityPercent}%`;
}

function syncTextSettingsWithSelectedShape(): void {
  const textShape = getSelectedTextShape();

  if (!textShape) {
    textSettingsPopover.classList.add('hidden');
    return;
  }

  textSettingsPopover.classList.remove('hidden');

  const content = getTextContent(textShape);
  const fontSize = Math.round(getTextFontSize(textShape));
  const scalePercent = Math.round(getTextScale(textShape) * 100);
  const opacityPercent = Math.round(clamp(textShape.opacity, 0, 1) * 100);
  const color = normalizeHexColor(textShape.fill) ?? '#E2E8F0';

  if (textContentInput.value !== content) {
    textContentInput.value = content;
  }

  textFontSizeInput.value = String(fontSize);
  textScaleSlider.value = String(scalePercent);
  textScaleValue.textContent = `${scalePercent}%`;
  textColorInput.value = color;
  textOpacitySlider.value = String(opacityPercent);
  textOpacityValue.textContent = `${opacityPercent}%`;
}

function applySelectedTextContent(nextText: string): void {
  const textShape = getSelectedTextShape();

  if (!textShape) {
    return;
  }

  textShape.text = nextText;
  render();
}

function applySelectedTextFontSize(nextFontSize: number): void {
  const textShape = getSelectedTextShape();

  if (!textShape || !Number.isFinite(nextFontSize)) {
    return;
  }

  textShape.fontSize = clamp(nextFontSize, 8, 300);
  render();
}

function applySelectedTextScale(nextScalePercent: number): void {
  const textShape = getSelectedTextShape();

  if (!textShape || !Number.isFinite(nextScalePercent)) {
    return;
  }

  textShape.fontScale = clamp(nextScalePercent, 30, 300) / 100;
  render();
}

function applySelectedShapeColor(newColor: string): void {
  const selectedShape = getSelectedShape();
  const normalized = normalizeHexColor(newColor);

  if (!selectedShape || !normalized) {
    return;
  }

  selectedShape.fill = normalized;
  render();
}

function applySelectedShapeOpacity(opacityPercent: number): void {
  const selectedShape = getSelectedShape();

  if (!selectedShape) {
    return;
  }

  selectedShape.opacity = clamp(opacityPercent, 0, 100) / 100;
  render();
}

async function pickColorWithEyedropper(): Promise<void> {
  const selectedShape = getSelectedShape();

  if (!selectedShape) {
    return;
  }

  const eyeDropperConstructor = (window as Window & {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }).EyeDropper;

  if (!eyeDropperConstructor) {
    window.alert('Eyedropper is not supported in this browser.');
    return;
  }

  try {
    const picker = new eyeDropperConstructor();
    const result = await picker.open();
    applySelectedShapeColor(result.sRGBHex);
  } catch {
    // User can cancel the eyedropper. No action needed.
  }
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
    text: { width: 320, height: 180 },
  };

  const size = defaultSizes[shapeType];

  const shape: Shape = {
    id: createId('shape'),
    type: shapeType,
    x: state.contextMenu.frameX - size.width / 2,
    y: state.contextMenu.frameY - size.height / 2,
    width: size.width,
    height: size.height,
    fill: shapeType === 'text' ? '#0F172A' : '#22d3ee',
    opacity: 1,
    text: shapeType === 'text' ? 'Edit this text from the Text Settings panel.' : undefined,
    fontSize: shapeType === 'text' ? 42 : undefined,
    fontScale: shapeType === 'text' ? 1 : undefined,
    fontFamily: shapeType === 'text' ? '"Space Grotesk", sans-serif' : undefined,
    lineHeight: shapeType === 'text' ? 1.25 : undefined,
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

shapeColorButton.addEventListener('click', (event) => {
  event.stopPropagation();

  if (!getSelectedShape()) {
    return;
  }

  setColorPickerVisible(!state.colorPickerVisible);
});

colorPickerPopover.addEventListener('click', (event) => {
  event.stopPropagation();
});

textSettingsPopover.addEventListener('click', (event) => {
  event.stopPropagation();
});

shapeColorInput.addEventListener('input', () => {
  applySelectedShapeColor(shapeColorInput.value);
});

shapeColorHexInput.addEventListener('change', () => {
  const normalized = normalizeHexColor(shapeColorHexInput.value);

  if (!normalized) {
    syncColorControlsWithSelectedShape();
    return;
  }

  applySelectedShapeColor(normalized);
});

for (const presetButton of colorPresetButtons) {
  presetButton.addEventListener('click', () => {
    const color = presetButton.dataset.color;

    if (!color) {
      return;
    }

    applySelectedShapeColor(color);
  });
}

opacitySlider.addEventListener('input', () => {
  const nextOpacity = Number(opacitySlider.value);

  if (!Number.isFinite(nextOpacity)) {
    return;
  }

  applySelectedShapeOpacity(nextOpacity);
});

opacityDecreaseButton.addEventListener('click', () => {
  const current = Number(opacitySlider.value);
  applySelectedShapeOpacity(current - 5);
});

opacityIncreaseButton.addEventListener('click', () => {
  const current = Number(opacitySlider.value);
  applySelectedShapeOpacity(current + 5);
});

eyedropperButton.addEventListener('click', async () => {
  await pickColorWithEyedropper();
});

textContentInput.addEventListener('input', () => {
  applySelectedTextContent(textContentInput.value);
});

textFontSizeInput.addEventListener('input', () => {
  const nextSize = Number(textFontSizeInput.value);
  applySelectedTextFontSize(nextSize);
});

textScaleSlider.addEventListener('input', () => {
  const nextScale = Number(textScaleSlider.value);
  applySelectedTextScale(nextScale);
});

textColorInput.addEventListener('input', () => {
  applySelectedShapeColor(textColorInput.value);
});

textOpacitySlider.addEventListener('input', () => {
  const nextOpacity = Number(textOpacitySlider.value);
  applySelectedShapeOpacity(nextOpacity);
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

  setColorPickerVisible(false);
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
  setColorPickerVisible(false);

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
    return;
  }

  if (event.key === 'Escape' && state.colorPickerVisible) {
    setColorPickerVisible(false);
  }
});

document.addEventListener('click', (event) => {
  const target = event.target as Node;

  if (state.contextMenu.visible && !contextMenu.contains(target)) {
    hideContextMenu();
  }

  if (
    state.colorPickerVisible &&
    !colorPickerPopover.contains(target) &&
    !shapeColorButton.contains(target) &&
    !textSettingsPopover.contains(target)
  ) {
    setColorPickerVisible(false);
  }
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
