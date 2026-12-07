import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

interface BottomSheetProps {
  onClose: () => void;
  maxWidthClass?: string;
  zIndexClass?: string;
  children: ReactNode;
}

/**
 * Stage-locked swipeable BottomSheet modal container.
 *
 * - Uses `absolute inset-0` inside `.game-stage` so no modal or sheet can ever
 *   escape the centered 9:16 play area or stretch across wide monitors.
 * - Enforces >= 60px top safe clearance and >= 12px bottom safe inset.
 * - Body scrolls smoothly when content exceeds available stage height.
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

  const onHandlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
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
    const dy = Math.max(0, e.clientY - startYRef.current);
    setDragY(dy);
  };

  const onHandlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (startYRef.current === null) return;
    const dy = Math.max(0, e.clientY - startYRef.current);
    const dt = Math.max(1, performance.now() - startTsRef.current);
    const velocity = dy / dt; // px/ms
    startYRef.current = null;
    setDragging(false);
    if (dy > 85 || (dy > 35 && velocity > 0.45)) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
  };

  return (
    <div
      data-modal-backdrop="true"
      className={`anim-fade absolute inset-0 ${zIndexClass} flex items-end justify-center bg-[#0d0414]/72 px-2 pb-2`}
      style={{
        paddingTop: "max(60px, env(safe-area-inset-top))",
        paddingBottom: "max(12px, env(safe-area-inset-bottom))",
      }}
      onClick={onClose}
    >
      <div
        data-modal-sheet="true"
        className="panel sheet-slide-up flex min-h-0 w-full max-w-full flex-col overflow-hidden rounded-[26px]"
        style={{
          maxHeight: "calc(100dvh - max(60px, env(safe-area-inset-top)) - max(12px, env(safe-area-inset-bottom)))",
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Swipe-down grabber handle */}
        <div
          className="flex shrink-0 cursor-grab touch-none items-center justify-center pt-2.5 pb-1 active:cursor-grabbing"
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerEnd}
          onPointerCancel={onHandlePointerEnd}
          aria-label="Swipe down to close"
        >
          <div className="h-1.5 w-11 rounded-full bg-white/30" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 pt-1.5 pb-4">
          {children}
        </div>
      </div>
    </div>
  );
}
