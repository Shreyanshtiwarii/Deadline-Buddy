import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Last known OS value, so components mounted after the first lookup get the right answer on their first render. */
let cached = false;

/** True when the user asked the OS to reduce motion (iOS "Reduce Motion", Android "Remove animations", web prefers-reduced-motion). */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(cached);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        cached = v;
        if (alive) setReduce(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      cached = v;
      if (alive) setReduce(v);
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
