import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { useSyncExternalStore } from "react";
import { readRecentSearches } from "../../lib/storage";
import { useSidebarLayout } from "../../context/SidebarLayoutContext";
import { IconHistory, IconHome, IconLibrary, IconSearch } from "../icons/NavIcons";

function subscribeRecent(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("cue-recent-updated", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("cue-recent-updated", cb);
  };
}

function getRecentSnapshot() {
  return readRecentSearches().join("|");
}

function navItemClass(isActive: boolean, showLabels: boolean) {
  return [
    "flex items-center gap-3 rounded-md text-[13.5px] no-underline overflow-hidden",
    "transition-[background,color] duration-[120ms]",
    showLabels ? "justify-start px-4 py-[9px]" : "justify-center px-2.5 py-[9px]",
    isActive
      ? "text-white font-medium bg-nav-active"
      : "text-nav-inactive font-normal hover:bg-white/[0.05]",
  ].join(" ");
}

function IconSidebarLayout() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <rect
        x="1" y="2" width="14" height="12" rx="2"
        fill="none" stroke="currentColor" strokeWidth="1.3"
      />
      <line x1="5.5" y1="2" x2="5.5" y2="14" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function ModeOption({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "relative w-full flex items-center pl-3 pr-2.5 py-[7px] rounded-md border-none",
        "text-[13px] cursor-pointer transition-[background,color] duration-[100ms] text-left whitespace-nowrap",
        selected
          ? "bg-white/[0.06] text-white/90 font-medium"
          : "bg-transparent text-white/45 font-normal hover:bg-white/[0.04]",
      ].join(" ")}
    >
      {selected && (
        <span className="absolute left-0 top-[20%] h-[60%] w-0.5 rounded-sm bg-green" />
      )}
      {label}
    </button>
  );
}

export function Sidebar() {
  const {
    widthPx,
    collapsed,
    setCollapsed,
    expandOnHover,
    setExpandOnHover,
    showRecent,
    showLabels,
    onAsidePointerEnter,
    onAsidePointerLeave,
    settingsMenuOpen,
    setSettingsMenuOpen,
  } = useSidebarLayout();

  const recentKey = useSyncExternalStore(subscribeRecent, getRecentSnapshot, getRecentSnapshot);
  const recent = recentKey ? recentKey.split("|").filter(Boolean) : [];
  const asideRef = useRef<HTMLElement>(null);

  const mode: "expanded" | "collapsed" | "hover" =
    !collapsed ? "expanded" : expandOnHover ? "hover" : "collapsed";

  const setMode = (m: "expanded" | "collapsed" | "hover") => {
    if (m === "expanded") { setCollapsed(false); setExpandOnHover(false); }
    else if (m === "collapsed") { setCollapsed(true); setExpandOnHover(false); }
    else { setCollapsed(true); setExpandOnHover(true); }
  };

  useEffect(() => {
    if (!settingsMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (asideRef.current && !asideRef.current.contains(e.target as Node)) {
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [settingsMenuOpen, setSettingsMenuOpen]);

  return (
    <aside
      ref={asideRef}
      onPointerEnter={onAsidePointerEnter}
      onPointerLeave={onAsidePointerLeave}
      className="fixed left-0 top-0 h-screen flex flex-col overflow-hidden bg-bg border-r border-border z-20 transition-[width] duration-[180ms] ease-out"
      style={{ width: widthPx, padding: "16px 10px 10px" }}
    >
      {/* Logo */}
      <div className="flex items-center justify-start pb-[18px] pt-0.5 px-4">
        <span className="font-bold text-[19px] tracking-tight">Cue</span>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-px">
        <NavLink to="/" end title={!showLabels ? "Home" : undefined}
          className={({ isActive }) => navItemClass(isActive, showLabels)}>
          <IconHome />
          {showLabels && <span>Home</span>}
        </NavLink>
        <NavLink to="/search" title={!showLabels ? "Search" : undefined}
          className={({ isActive }) => navItemClass(isActive, showLabels)}>
          <IconSearch />
          {showLabels && <span>Search</span>}
        </NavLink>
        <NavLink to="/library" title={!showLabels ? "Library" : undefined}
          className={({ isActive }) => navItemClass(isActive, showLabels)}>
          <IconLibrary />
          {showLabels && <span>Library</span>}
        </NavLink>
        <NavLink to="/history" title={!showLabels ? "History" : undefined}
          className={({ isActive }) => navItemClass(isActive, showLabels)}>
          <IconHistory />
          {showLabels && <span>History</span>}
        </NavLink>
      </nav>

      {/* Recent searches */}
      {showLabels && showRecent && (
        <div className="mt-5">
          <div className="text-[10px] font-semibold text-faint uppercase tracking-[0.6px] px-2.5 pb-2">
            Recent
          </div>
          <ul className="list-none m-0 p-0 max-h-[130px] overflow-hidden">
            {recent.length === 0 && (
              <li className="px-2.5 py-1.5 text-[12.5px] text-gray">
                No recent searches
              </li>
            )}
            {recent.map((q) => (
              <li key={q} className="py-0.5 px-2.5">
                <NavLink
                  to={`/search?q=${encodeURIComponent(q)}`}
                  className="block text-[12.5px] text-gray/60 truncate"
                >
                  {q}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex-1" />

      {/* Settings panel + trigger */}
      <div className="relative flex justify-start">
        {/* Panel — fixed so it escapes overflow:hidden */}
        {settingsMenuOpen && (
          <div
            className="fixed z-50 w-[200px] rounded-[9px] p-1.5 border border-white/[0.09]"
            style={{
              bottom: 50,
              left: 8,
              background: "hsl(0 0% 10%)",
              boxShadow: "0 -4px 24px rgba(0,0,0,0.6)",
            }}
          >
            <p className="m-0 px-2.5 pt-1.5 pb-1.5 text-[11px] font-medium text-white/30 tracking-[0.3px]">
              Sidebar control
            </p>
            <ModeOption label="Expanded"       selected={mode === "expanded"} onClick={() => setMode("expanded")} />
            <ModeOption label="Collapsed"      selected={mode === "collapsed"} onClick={() => setMode("collapsed")} />
            <ModeOption label="Expand on hover" selected={mode === "hover"}    onClick={() => setMode("hover")} />
          </div>
        )}

        {/* Trigger */}
        <button
          type="button"
          aria-label="Sidebar settings"
          aria-expanded={settingsMenuOpen}
          onClick={() => setSettingsMenuOpen(!settingsMenuOpen)}
          className={[
            "flex items-center justify-center w-[30px] h-[30px] rounded-md border-none",
            "cursor-pointer transition-[background,color] duration-[120ms] flex-shrink-0",
            settingsMenuOpen
              ? "bg-white/[0.08] text-white/80"
              : "bg-transparent text-white/30 hover:text-white/60",
          ].join(" ")}
        >
          <IconSidebarLayout />
        </button>
      </div>
    </aside>
  );
}
