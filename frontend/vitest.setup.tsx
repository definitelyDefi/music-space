import "@testing-library/jest-dom";

// Mock EventSource globally
class MockEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;
  readyState = MockEventSource.OPEN;
  url: string;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  onopen: ((e: Event) => void) | null = null;

  constructor(url: string) {
    this.url = url;
  }

  close() {
    this.readyState = MockEventSource.CLOSED;
  }

  dispatchMessage(data: string) {
    this.onmessage?.({data} as MessageEvent);
  }

  dispatchError() {
    this.onerror?.(new Event("error"));
  }
}

(global as any).EventSource = MockEventSource;

// Mock Audio (must include addEventListener/removeEventListener)
(global as any).Audio = class {
  src = "";
  volume = 1;
  paused = true;
  currentTime = 0;
  duration = 0;
  private _listeners: Record<string, Array<() => void>> = {};

  addEventListener(type: string, fn: () => void) {
    if (!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(fn);
  }
  removeEventListener(type: string, fn: () => void) {
    if (this._listeners[type]) {
      this._listeners[type] = this._listeners[type].filter((f) => f !== fn);
    }
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  load() {}
};

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(window, "localStorage", {value: localStorageMock});

// Reset localStorage before each test
beforeEach(() => {
  localStorageMock.clear();
});

// Suppress noisy React Router warnings in tests
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({pathname: "/", search: "", hash: "", state: null}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    Link: ({children, to, onClick, className}: any) => (
      <a href={to} onClick={onClick} className={className}>{children}</a>
    ),
  };
});
