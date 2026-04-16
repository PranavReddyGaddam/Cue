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

export type NowPlaying = { title: string; source: string } | null;

export interface PlaybackContextValue {
  nowPlaying: NowPlaying;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  setNowPlayingMeta: (n: NowPlaying) => void;
  loadTrackFromBase64: (
    b64: string,
    mime: string,
    meta: { title: string; source: string },
  ) => void;
  play: () => void;
  pause: () => void;
  seek: (t: number) => void;
  setVolume: (v: number) => void;
}

const PlaybackContext = createContext<PlaybackContextValue | null>(null);

export function PlaybackProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [nowPlaying, setNowPlayingMeta] = useState<NowPlaying>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);

  useEffect(() => {
    const a = new Audio();
    audioRef.current = a;
    const onTime = () => setCurrentTime(a.currentTime);
    const onDur = () => setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    const onEnded = () => setIsPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("durationchange", onDur);
    a.addEventListener("loadedmetadata", onDur);
    a.addEventListener("ended", onEnded);
    a.addEventListener("play", () => setIsPlaying(true));
    a.addEventListener("pause", () => setIsPlaying(false));
    a.volume = volume;
    return () => {
      a.pause();
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("durationchange", onDur);
      a.removeEventListener("loadedmetadata", onDur);
      a.removeEventListener("ended", onEnded);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const loadTrackFromBase64 = useCallback(
    (b64: string, mime: string, meta: { title: string; source: string }) => {
      const a = audioRef.current;
      if (!a) return;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime || "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      a.src = url;
      a.load();
      setNowPlayingMeta(meta);
      setCurrentTime(0);
    },
    [],
  );

  const play = useCallback(() => {
    void audioRef.current?.play();
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const seek = useCallback((t: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = t;
    setCurrentTime(t);
  }, []);

  const setVolume = useCallback((v: number) => {
    setVolumeState(Math.max(0, Math.min(1, v)));
  }, []);

  const value = useMemo<PlaybackContextValue>(
    () => ({
      nowPlaying,
      isPlaying,
      currentTime,
      duration,
      volume,
      setNowPlayingMeta,
      loadTrackFromBase64,
      play,
      pause,
      seek,
      setVolume,
    }),
    [
      nowPlaying,
      isPlaying,
      currentTime,
      duration,
      volume,
      setNowPlayingMeta,
      loadTrackFromBase64,
      play,
      pause,
      seek,
      setVolume,
    ],
  );

  return (
    <PlaybackContext.Provider value={value}>{children}</PlaybackContext.Provider>
  );
}

export function usePlayback() {
  const ctx = useContext(PlaybackContext);
  if (!ctx) throw new Error("usePlayback outside PlaybackProvider");
  return ctx;
}
