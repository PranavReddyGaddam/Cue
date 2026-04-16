import { Outlet } from "react-router-dom";
import { useSidebarLayout } from "../../context/SidebarLayoutContext";
import { Sidebar } from "./Sidebar";
import { PlaybackBar } from "./PlaybackBar";

export function AppLayout() {
  const { widthPx } = useSidebarLayout();

  return (
    <>
      <Sidebar />
      <main
        className="bg-black min-h-screen pt-8 transition-[margin-left] duration-[180ms] ease-out"
        style={{
          marginLeft: widthPx,
          paddingBottom: "calc(var(--playback-height) + 24px)",
        }}
      >
        <Outlet />
      </main>
      <PlaybackBar />
    </>
  );
}
