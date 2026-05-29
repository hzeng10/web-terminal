import { useRef, useCallback } from "react";
import { useTerminalStore } from "./terminalStore";
import TerminalSession from "./TerminalSession";
import type { FloatingWindow } from "./types";

interface Props {
  window: FloatingWindow;
}

export default function TerminalWindow({ window: win }: Props) {
  const closeWindow = useTerminalStore((s) => s.closeWindow);
  const updateWindowPos = useTerminalStore((s) => s.updateWindowPos);
  const updateWindowSize = useTerminalStore((s) => s.updateWindowSize);
  const sessions = useTerminalStore((s) => s.sessions);

  const isDragging = useRef(false);
  const dragOrigin = useRef({ x: 0, y: 0, winX: 0, winY: 0 });
  const isResizing = useRef(false);
  const resizeOrigin = useRef({ x: 0, y: 0, w: 0, h: 0 });

  const session = sessions.find((s) => s.id === win.sessionId);

  const onTitleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      isDragging.current = true;
      dragOrigin.current = { x: e.clientX, y: e.clientY, winX: win.x, winY: win.y };

      const onMove = (ev: MouseEvent) => {
        if (!isDragging.current) return;
        const dx = ev.clientX - dragOrigin.current.x;
        const dy = ev.clientY - dragOrigin.current.y;
        updateWindowPos(win.id, dragOrigin.current.winX + dx, dragOrigin.current.winY + dy);
      };
      const onUp = () => {
        isDragging.current = false;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [win.id, win.x, win.y, updateWindowPos]
  );

  const onResizeMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      isResizing.current = true;
      resizeOrigin.current = { x: e.clientX, y: e.clientY, w: win.w, h: win.h };

      const onMove = (ev: MouseEvent) => {
        if (!isResizing.current) return;
        const dw = ev.clientX - resizeOrigin.current.x;
        const dh = ev.clientY - resizeOrigin.current.y;
        updateWindowSize(
          win.id,
          Math.max(300, resizeOrigin.current.w + dw),
          Math.max(200, resizeOrigin.current.h + dh)
        );
      };
      const onUp = () => {
        isResizing.current = false;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [win.id, win.w, win.h, updateWindowSize]
  );

  return (
    <div
      style={{
        position: "fixed",
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        zIndex: 9000,
        display: "flex",
        flexDirection: "column",
        background: "#1e1e1e",
        border: "1px solid #454545",
        borderRadius: 4,
        boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
        overflow: "hidden",
      }}
    >
      <div
        onMouseDown={onTitleMouseDown}
        style={{
          display: "flex",
          alignItems: "center",
          padding: "4px 8px",
          background: "#252526",
          borderBottom: "1px solid #454545",
          cursor: "move",
          userSelect: "none",
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 12, color: "#cccccc", flex: 1 }}>
          {session?.title ?? "Terminal"}
        </span>
        <button
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => closeWindow(win.id)}
          style={{
            background: "none",
            border: "none",
            color: "#999",
            cursor: "pointer",
            padding: "0 4px",
            fontSize: 12,
          }}
          title="Close window"
        >
          ✕
        </button>
      </div>

      <div style={{ flex: 1, overflow: "hidden", minHeight: 0 }}>
        <TerminalSession sessionId={win.sessionId} active={true} />
      </div>

      <div
        onMouseDown={onResizeMouseDown}
        style={{
          position: "absolute",
          right: 0,
          bottom: 0,
          width: 14,
          height: 14,
          cursor: "se-resize",
        }}
      />
    </div>
  );
}
