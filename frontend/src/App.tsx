import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { GenerationProvider } from "./context/GenerationContext";
import { PlaybackProvider } from "./context/PlaybackContext";
import { SidebarLayoutProvider } from "./context/SidebarLayoutContext";
import { HistoryPage } from "./pages/HistoryPage";
import { LandingPage } from "./pages/LandingPage";
import { LibraryPage } from "./pages/LibraryPage";
import { ResultPage } from "./pages/ResultPage";
import { SearchPage } from "./pages/SearchPage";

export default function App() {
  return (
    <BrowserRouter>
      <PlaybackProvider>
        <GenerationProvider>
          <SidebarLayoutProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/result/:id" element={<ResultPage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route path="/history" element={<HistoryPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SidebarLayoutProvider>
        </GenerationProvider>
      </PlaybackProvider>
    </BrowserRouter>
  );
}
