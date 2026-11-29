import { useRef, type PointerEvent, type RefObject } from "react";

export default function useSheetDrag(dialog: RefObject<HTMLDialogElement | null>, onClose: () => void, disabled = false) {
  const drag = useRef<{ pointer: number; start: number; distance: number } | null>(null);
  function reset() {
    drag.current = null;
    const node = dialog.current;
    if (node) { node.style.removeProperty("transition"); node.style.removeProperty("transform"); }
  }
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
      drag.current = { pointer: event.pointerId, start: event.clientY, distance: 0 };
      event.currentTarget.setPointerCapture(event.pointerId);
      if (dialog.current) dialog.current.style.setProperty("transition", "none");
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!drag.current || drag.current.pointer !== event.pointerId || !dialog.current) return;
      drag.current.distance = Math.max(0, event.clientY - drag.current.start);
      dialog.current.style.setProperty("transform", `translateY(${drag.current.distance}px)`);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (!drag.current || drag.current.pointer !== event.pointerId) return;
      const distance = drag.current.distance;
      const threshold = Math.min(120, (dialog.current?.clientHeight ?? 400) * 0.25);
      reset();
      if (distance >= threshold) onClose();
    },
    onPointerCancel: reset,
    onLostPointerCapture: reset,
  };
}
