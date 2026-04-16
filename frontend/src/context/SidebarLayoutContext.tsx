import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

const LS_COLLAPSED = "cue_sidebar_collapsed";
const LS_EXPAND_HOVER = "cue_sidebar_expand_on_hover";
const LS_SHOW_RECENT = "cue_sidebar_show_recent";

const EXPANDED_PX = 240;
const COLLAPSED_PX = 72;

function readBool(key: string, defaultValue: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return defaultValue;
    return v === "1" || v === "true";
  } catch {
    return defaultValue;
  }
}

export interface SidebarLayoutContextValue {
  /** Current pixel width of the sidebar rail */
  widthPx: number;
  /** User prefers the narrow icon-only rail */
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  /** When collapsed, hovering the sidebar temporarily expands it */
  expandOnHover: boolean;
  setExpandOnHover: (v: boolean) => void;
  /** Show the recent searches section */
  showRecent: boolean;
  setShowRecent: (v: boolean) => void;
  /** Whether labels / recent list are visible (expanded rail) */
  showLabels: boolean;
  onAsidePointerEnter: () => void;
  onAsidePointerLeave: () => void;
  settingsMenuOpen: boolean;
  setSettingsMenuOpen: (v: boolean) => void;
}

const SidebarLayoutContext = createContext<SidebarLayoutContextValue | null>(
  null,
);

export function SidebarLayoutProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsedState] = useState(() =>
    readBool(LS_COLLAPSED, false),
  );
  const [expandOnHover, setExpandOnHoverState] = useState(() =>
    readBool(LS_EXPAND_HOVER, true),
  );
  const [showRecent, setShowRecentState] = useState(() =>
    readBool(LS_SHOW_RECENT, true),
  );
  const [railHovered, setRailHovered] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showLabels =
    !collapsed || (collapsed && expandOnHover && railHovered);

  const widthPx = collapsed
    ? expandOnHover && railHovered
      ? EXPANDED_PX
      : COLLAPSED_PX
    : EXPANDED_PX;

  const setCollapsed = useCallback((v: boolean) => {
    setCollapsedState(v);
    try {
      localStorage.setItem(LS_COLLAPSED, v ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (!v) setSettingsMenuOpen(false);
  }, []);

  const setExpandOnHover = useCallback((v: boolean) => {
    setExpandOnHoverState(v);
    try {
      localStorage.setItem(LS_EXPAND_HOVER, v ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const setShowRecent = useCallback((v: boolean) => {
    setShowRecentState(v);
    try {
      localStorage.setItem(LS_SHOW_RECENT, v ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const onAsidePointerEnter = useCallback(() => {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    setRailHovered(true);
  }, []);

  const onAsidePointerLeave = useCallback(() => {
    leaveTimer.current = setTimeout(() => {
      setRailHovered(false);
      leaveTimer.current = null;
    }, 120);
  }, []);

  useEffect(
    () => () => {
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    },
    [],
  );

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--sidebar-current-width",
      `${widthPx}px`,
    );
  }, [widthPx]);

  const value = useMemo<SidebarLayoutContextValue>(
    () => ({
      widthPx,
      collapsed,
      setCollapsed,
      expandOnHover,
      setExpandOnHover,
      showRecent,
      setShowRecent,
      showLabels,
      onAsidePointerEnter,
      onAsidePointerLeave,
      settingsMenuOpen,
      setSettingsMenuOpen,
    }),
    [
      widthPx,
      collapsed,
      setCollapsed,
      expandOnHover,
      setExpandOnHover,
      showRecent,
      setShowRecent,
      showLabels,
      onAsidePointerEnter,
      onAsidePointerLeave,
      settingsMenuOpen,
    ],
  );

  return (
    <SidebarLayoutContext.Provider value={value}>
      {children}
    </SidebarLayoutContext.Provider>
  );
}

export function useSidebarLayout() {
  const ctx = useContext(SidebarLayoutContext);
  if (!ctx) {
    throw new Error("useSidebarLayout outside SidebarLayoutProvider");
  }
  return ctx;
}
