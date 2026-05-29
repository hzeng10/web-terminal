import { create } from "zustand";
import { nanoid } from "nanoid";
import type { SessionInfo, FloatingWindow } from "./types";

interface TerminalState {
  paneOpen: boolean;
  sessions: SessionInfo[];
  activeSessionId: string | null;
  windows: FloatingWindow[];

  openPane: () => void;
  closePane: () => void;
  togglePane: () => void;
  addSession: () => string;
  removeSession: (id: string) => void;
  setActiveSession: (id: string) => void;
  popOutSession: (id: string) => void;
  closeWindow: (id: string) => void;
  updateWindowPos: (id: string, x: number, y: number) => void;
  updateWindowSize: (id: string, w: number, h: number) => void;
}

export const useTerminalStore = create<TerminalState>((set, get) => ({
  paneOpen: false,
  sessions: [],
  activeSessionId: null,
  windows: [],

  openPane: () => {
    const { sessions, addSession } = get();
    if (sessions.length === 0) addSession();
    set({ paneOpen: true });
  },

  closePane: () => set({ paneOpen: false }),

  togglePane: () => {
    const { paneOpen, openPane, closePane } = get();
    if (paneOpen) closePane(); else openPane();
  },

  addSession: () => {
    const id = nanoid();
    const idx = get().sessions.length + 1;
    set((s) => ({
      sessions: [...s.sessions, { id, title: `Terminal ${idx}` }],
      activeSessionId: id,
    }));
    return id;
  },

  removeSession: (id) => {
    set((s) => {
      const sessions = s.sessions.filter((sess) => sess.id !== id);
      let activeSessionId = s.activeSessionId;
      if (activeSessionId === id) {
        activeSessionId = sessions.length > 0 ? sessions[sessions.length - 1].id : null;
      }
      return { sessions, activeSessionId, paneOpen: sessions.length > 0 ? s.paneOpen : false };
    });
  },

  setActiveSession: (id) => set({ activeSessionId: id }),

  popOutSession: (id) => {
    const session = get().sessions.find((s) => s.id === id);
    if (!session) return;
    const win: FloatingWindow = {
      id: nanoid(),
      sessionId: id,
      x: Math.max(0, window.innerWidth - 640 - 20),
      y: Math.max(0, window.innerHeight - 400 - 20),
      w: 640,
      h: 400,
    };
    set((s) => {
      const sessions = s.sessions.filter((sess) => sess.id !== id);
      let activeSessionId = s.activeSessionId;
      if (activeSessionId === id) {
        activeSessionId = sessions.length > 0 ? sessions[sessions.length - 1].id : null;
      }
      return {
        sessions,
        activeSessionId,
        windows: [...s.windows, win],
        paneOpen: sessions.length > 0 ? s.paneOpen : false,
      };
    });
  },

  closeWindow: (id) =>
    set((s) => ({ windows: s.windows.filter((w) => w.id !== id) })),

  updateWindowPos: (id, x, y) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, x, y } : w)),
    })),

  updateWindowSize: (id, width, height) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, w: width, h: height } : w)),
    })),
}));
