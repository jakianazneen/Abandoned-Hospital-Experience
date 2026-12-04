import { forwardRef } from "react";

interface Props {
  className?: string;
  style?: React.CSSProperties;
  variant?: "standing" | "leaning";
}

/** A soft human shadow. Always rendered blurred so it reads as a shadow, never a cartoon. */
const Silhouette = forwardRef<HTMLDivElement, Props>(function Silhouette({ className = "", style, variant = "standing" }, ref) {
  return (
    <div ref={ref} className={`silhouette ${className}`} style={style} aria-hidden="true">
      <svg viewBox="0 0 100 300" preserveAspectRatio="xMidYMax meet">
        {variant === "standing" ? (
          <path d="M50 6c11 0 18 9 18 24 0 12-5 22-12 25l-1 4c12 2 22 6 27 12 8 9 10 26 11 48l3 70c0 8-8 9-10 1l-6-58-2 74-3 92H58l-6-86h-4l-6 86H25l-3-92-2-74-6 58c-2 8-10 7-10-1l3-70c1-22 3-39 11-48 5-6 15-10 27-12l-1-4C37 52 32 42 32 30 32 15 39 6 50 6z" />
        ) : (
          <path d="M56 10c10 1 16 11 14 25-1 10-6 18-12 21l1 5c11 4 19 10 23 18 6 12 6 30 5 50l-3 64c-1 7-8 7-9 0l-3-52-4 70-4 86H48l-3-84-5 0-7 84H17l2-90 0-70-5 50c-1 7-9 6-9-1l4-62c2-24 6-38 15-46 6-5 13-8 22-10l0-5c-7-5-10-14-9-24 2-13 10-20 19-19z" />
        )}
      </svg>
    </div>
  );
});

export default Silhouette;
