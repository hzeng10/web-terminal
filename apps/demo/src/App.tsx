import { TerminalPane, TerminalWindow, useTerminalStore } from "web-terminal-react";

export default function App() {
  const paneOpen = useTerminalStore((s) => s.paneOpen);
  const togglePane = useTerminalStore((s) => s.togglePane);
  const windows = useTerminalStore((s) => s.windows);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "#1a1a1a",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 16px",
          background: "#252526",
          borderBottom: "1px solid #374151",
          flexShrink: 0,
        }}
      >
        <span style={{ color: "#cccccc", fontSize: 14, fontWeight: 600 }}>
          Web Terminal Demo
        </span>
        <div style={{ flex: 1 }} />
        <button
          onClick={togglePane}
          style={{
            padding: "4px 12px",
            fontSize: 12,
            border: "none",
            borderRadius: 4,
            cursor: "pointer",
            background: paneOpen ? "#3b82f6" : "#374151",
            color: "#ffffff",
            transition: "background-color 150ms",
          }}
        >
          Terminal
        </button>
      </div>

      {/* Main content */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#6b7280",
          fontSize: 14,
          minHeight: 0,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⌨️</div>
          <div>
            Click <strong style={{ color: "#cccccc" }}>Terminal</strong> in the toolbar to open a
            shell
          </div>
          <div style={{ marginTop: 8, fontSize: 12, color: "#4b5563" }}>
            Multiple tabs · Pop-out floating windows · Full PTY emulation
          </div>
        </div>
      </div>

      {/* Terminal pane */}
      {paneOpen && <TerminalPane />}

      {/* Floating windows */}
      {windows.map((win) => (
        <TerminalWindow key={win.id} window={win} />
      ))}
    </div>
  );
}
