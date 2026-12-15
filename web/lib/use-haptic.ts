"use client";

import { useCallback, useEffect, useRef } from "react";

/* A short haptic tick. Android and most browsers: navigator.vibrate. iOS
   Safari has no vibrate API, but toggling an <input type="checkbox" switch>
   plays the system haptic, so one sits off-screen for that. Unlike the
   react-haptic package this replaces, the switch is hidden from assistive
   tech (aria-hidden) and from the tab order (tabIndex -1), so keyboard and
   screen-reader users never land on an unlabeled checkbox. */
export function useHaptic(duration = 100) {
  const labelRef = useRef<HTMLLabelElement | null>(null);

  useEffect(() => {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText =
      "position:fixed;right:0;bottom:0;width:1px;height:1px;margin:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%);pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.tabIndex = -1;
    input.setAttribute("switch", "");
    label.append(input);
    document.body.append(label);
    labelRef.current = label;
    return () => {
      label.remove();
      labelRef.current = null;
    };
  }, []);

  return useCallback(() => {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(duration);
      return;
    }
    labelRef.current?.click();
  }, [duration]);
}
