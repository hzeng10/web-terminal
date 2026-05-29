import { useRef, useState, useCallback } from "react";
import { useTerminalStore } from "./terminalStore";
import TerminalSession from "./TerminalSession";

interface Props {
  className?: string;
}

const MIN_HEIGHT = 100;
const MAX_HEIGHT_RATIO = 0.6;
const DEFAULT_HEIGHT = 280;

export default function TerminalPane({ className = "" }: Props) {
  const sessions = useTerminalStore((s) => s.sessions);
  const activeSessionId = useTerminalStore((s) => s.activeSessionId);
  const closePane = useTerminalStore((s) => s.closePane);
  const addSession = useTerminalStore((s) => s.addSession);
  const removeSession = useTerminalStore((s) => s.removeSession);
  const setActiveSession = useTerminalStore((s) => s.setActiveSession);
  const popOutSession = useTerminalStore((s) => s.popOutSession);

  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  const isDragging = useRef(false);
  const dragStartY = useRef(0);
  const dragStartH = useRef(0);

  const onDragStart = useCallback(
    (e: React.MouseEvent) => {
      isDragging.current = true;
      dragStartY.current = e.clientY;
      dragStartH.current = height;

      const onMouseMove = (ev: MouseEvent) => {
        if (!isDragging.current) return;
        const delta = dragStartY.current - ev.clientY;
        const maxH = Math.floor(window.innerHeight * MAX_HEIGHT_RATIO);
        setHeight(Math.min(maxH, Math.max(MIN_HEIGHT, dragStartH.current + delta)));
      };

      const onMouseUp = () => {
        isDragging.current = false;
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [height]
  );

  function handleCloseTab(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    removeSession(id);
  }

  function handlePopOut() {
    if (activeSessionId) popOutSession(activeSessionId);
  }

  return (
    <div className={`wt-pane ${className}`} style={{ height }}>
      <div className="wt-drag-handle" onMouseDown={onDragStart} />

      <div className="wt-tabbar">
        <span className="wt-tabbar-label">TERMINAL</span>
        <div className="wt-tabs">
          {sessions.map((sess) => (
            <button
              key={sess.id}
              onClick={() => setActiveSession(sess.id)}
              className={`wt-tab${sess.id === activeSessionId ? " wt-tab-active" : ""}`}
            >
              {sess.title}
              <span
                className="wt-tab-close"
                onClick={(e) => handleCloseTab(e, sess.id)}
                title="Close terminal"
              >
                ✕
              </span>
            </button>
          ))}
          <button className="wt-tab-add" onClick={() => addSession()} title="New terminal">
            +
          </button>
        </div>
        <div className="wt-tabbar-actions">
          {activeSessionId && (
            <button className="wt-action-btn" onClick={handlePopOut} title="Pop out to window">
              ⬜
            </button>
          )}
          <button className="wt-action-btn" onClick={closePane} title="Close terminal panel">
            ✕
          </button>
        </div>
      </div>

      <div className="wt-sessions">
        {sessions.map((sess) => (
          <TerminalSession
            key={sess.id}
            sessionId={sess.id}
            active={sess.id === activeSessionId}
          />
        ))}
        {sessions.length === 0 && (
          <div className="wt-empty">No terminal sessions. Click + to open one.</div>
        )}
      </div>
    </div>
  );
}
