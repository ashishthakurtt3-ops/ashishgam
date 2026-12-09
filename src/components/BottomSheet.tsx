import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";

interface BottomSheetProps {
  onClose: () => void;
  desktopMaxWidth?: string;
  zIndexClass?: string;
  children: ReactNode;
}

/**
 * Swipeable BottomSheet portal locked inside the fixed 430x844 game stage.
 * Automatically normalizes swipe-down pointer deltas by the stage uniform scale.
 */
export default function BottomSheet({
  onClose,
  zIndexClass = "z-50",
  children,
}: BottomSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef<number | null>(null);
  const startTsRef = useRef<number>(0);
  const scaleRef = useRef<number>(1);

  const onHandlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const rawScale = Number(e.currentTarget.closest<HTMLElement>("[data-stage-scale]")?.dataset.stageScale || 1);
    scaleRef.current = Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1;
    startYRef.current = e.clientY;
    startTsRef.current = performance.now();
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const onHandlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (startYRef.current === null) return;
    const dy = Math.max(0, (e.clientY - startYRef.current) / scaleRef.current);
    setDragY(dy);
  };

  const onHandlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (startYRef.current === null) return;
    const dy = Math.max(0, (e.clientY - startYRef.current) / scaleRef.current);
    const dt = Math.max(1, performance.now() - startTsRef.current);
    const velocity = dy / dt; // logical px/ms
    startYRef.current = null;
    setDragging(false);
    if (dy > 85 || (dy > 35 && velocity > 0.45)) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  const sheetStyle: CSSProperties = {
    transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
    transition: dragging ? "none" : "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)",
  };

  const content = (
    <div
      data-modal-backdrop="true"
      className={`bs-backdrop anim-fade pointer-events-auto absolute inset-0 ${zIndexClass} flex justify-center`}
      onClick={onClose}
    >
      <div
        data-modal-sheet="true"
        className="bs-sheet panel sheet-slide-up flex min-h-0 flex-col overflow-hidden"
        style={sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Swipe-down grabber handle */}
        <div
          className="bs-handle shrink-0 cursor-grab touch-none items-center justify-center pt-2.5 pb-1 active:cursor-grabbing"
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerEnd}
          onPointerCancel={onHandlePointerEnd}
          aria-label="Swipe down to close"
        >
          <div className="h-1.5 w-11 rounded-full bg-white/30" />
        </div>

        <div className="bs-body flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
          {children}
        </div>
      </div>
    </div>
  );

  const portalTarget = typeof document !== "undefined" ? document.getElementById("modal-root") : null;
  return portalTarget ? createPortal(content, portalTarget) : content;
}
