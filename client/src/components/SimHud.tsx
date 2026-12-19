import type { CSSProperties } from "react";
import type { SimActionId, SimCharacterState } from "../scene/devices/sim-character";

export interface SimHudProps {
  open: boolean;
  state: SimCharacterState | null;
  onAction: (action: SimActionId) => void;
  onClose: () => void;
}

const ACTIONS: ReadonlyArray<{ id: SimActionId; label: string; title: string }> = [
  { id: "wave", label: "Wave", title: "Wave and say Sul sul" },
  { id: "dj", label: "DJ", title: "Walk over and spin on the Roland 909 turntables" },
  { id: "crates", label: "Dig Crates", title: "Browse the Amoeba vinyl crate" },
  { id: "dance", label: "Dance", title: "Break into a Sim groove" },
  { id: "chill", label: "Chill", title: "Hang out by the bay window and DYVLINGE chair" },
  { id: "mood", label: "Mood", title: "Cycle plumbob mood and color" },
  { id: "wander", label: "Wander", title: "Resume autonomous room wandering" },
];

function PlumbobIcon({ color }: { color: string }) {
  return (
    <svg
      width="16"
      height="22"
      viewBox="0 0 16 22"
      fill="none"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        filter: `drop-shadow(0 0 6px ${color}88)`,
      }}
    >
      <polygon points="8,1 14.5,11 8,21 1.5,11" fill={color} fillOpacity="0.92" />
      <polygon points="8,1 14.5,11 8,11" fill="#ffffff" fillOpacity="0.28" />
      <polygon points="8,1 1.5,11 8,11" fill="#ffffff" fillOpacity="0.14" />
      <polygon points="8,1 14.5,11 8,21 1.5,11" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
    </svg>
  );
}

export function SimHud({ open, state, onAction, onClose }: SimHudProps) {
  if (!open) return null;

  const moodColor = state?.moodColor ?? "#2ee86c";
  const moodLabel = state?.moodLabel ?? "Happy";
  const stationLabel = state?.stationLabel ?? "Open Floor";
  const activeId = state?.activity ?? "wander";

  const wrapperStyle: CSSProperties = {
    position: "fixed",
    right: "max(18px, env(safe-area-inset-right, 18px))",
    bottom: "max(76px, calc(66px + env(safe-area-inset-bottom, 0px)))",
    zIndex: 18,
    width: "min(92vw, 460px)",
    pointerEvents: "auto",
  };

  const cardStyle: CSSProperties = {
    display: "grid",
    gap: "10px",
    padding: "12px 14px",
    borderRadius: "20px",
    background: "rgba(22, 21, 20, 0.84)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    border: "1px solid rgba(244, 241, 234, 0.16)",
    boxShadow: "0 18px 46px rgba(0, 0, 0, 0.45)",
    color: "#f4f1ea",
    fontFamily: '"Outfit", "DejaVu Sans", sans-serif',
  };

  const headerStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
  };

  const titleGroupStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    minWidth: 0,
  };

  const badgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "3px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    background: `${moodColor}22`,
    border: `1px solid ${moodColor}66`,
    color: "#f4f1ea",
  };

  const closeBtnStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    borderRadius: "999px",
    border: "1px solid rgba(244, 241, 234, 0.16)",
    background: "rgba(244, 241, 234, 0.06)",
    color: "#f4f1ea",
    fontSize: "16px",
    lineHeight: 1,
    cursor: "pointer",
    flexShrink: 0,
  };

  const rowStyle: CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    gap: "7px",
  };

  return (
    <aside style={wrapperStyle} aria-label="Room Sim interactions">
      <div style={cardStyle}>
        <div style={headerStyle}>
          <div style={titleGroupStyle}>
            <PlumbobIcon color={moodColor} />
            <span style={badgeStyle}>{moodLabel}</span>
            <span
              style={{
                fontSize: "13px",
                color: "#b7b1a6",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {stationLabel}
              {state?.phase === "walking" ? " (walking)" : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={closeBtnStyle}
            aria-label="Close Sim menu"
            title="Close"
          >
            &times;
          </button>
        </div>

        <div style={rowStyle} role="group" aria-label="Sim actions">
          {ACTIONS.map((item) => {
            const isActive = activeId === item.id && item.id !== "mood";
            const pillStyle: CSSProperties = {
              padding: "7px 13px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: isActive ? 600 : 500,
              cursor: "pointer",
              transition: "background 140ms ease, border-color 140ms ease, color 140ms ease",
              border: isActive
                ? `1px solid ${moodColor}`
                : "1px solid rgba(244, 241, 234, 0.16)",
              background: isActive ? "#f4f1ea" : "rgba(244, 241, 234, 0.06)",
              color: isActive ? "#16130f" : "#f4f1ea",
            };
            return (
              <button
                key={item.id}
                type="button"
                title={item.title}
                aria-pressed={isActive}
                style={pillStyle}
                onClick={() => onAction(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
