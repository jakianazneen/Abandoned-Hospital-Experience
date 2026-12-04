import { useRef } from "react";
import { pointFlashlightAt } from "../hooks/useFlashlight";

interface HotspotProps {
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  hint?: string;
  onActivate: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Invisible-in-the-dark interactive object. The small marker only becomes
 * noticeable when the flashlight beam passes over it.
 */
export default function Hotspot({ x, y, w = 8, h = 8, label, hint, onActivate, disabled, className = "" }: HotspotProps) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={`hotspot ${className}`}
      style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
      aria-label={label}
      disabled={disabled}
      onFocus={() => pointFlashlightAt(ref.current)}
      onClick={(e) => {
        e.stopPropagation();
        onActivate();
      }}
    >
      <span className="hotspot-mark" aria-hidden="true" />
      <span className="hotspot-label" aria-hidden="true">
        {hint ?? label}
      </span>
    </button>
  );
}
