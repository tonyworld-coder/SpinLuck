import { useEffect, useState } from "react";

/**
 * Track an element's content width, clamped between min and max.
 */
export function useElementWidth(ref, { min = 180, max = 256 } = {}) {
  const [width, setWidth] = useState(max);

  useEffect(() => {
    const element = ref.current;

    if (!element) return;

    const update = () => {
      const next = Math.floor(element.getBoundingClientRect().width);

      if (next > 0) {
        setWidth(Math.min(max, Math.max(min, next)));
      }
    };

    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);

    return () => observer.disconnect();
  }, [ref, min, max]);

  return width;
}
