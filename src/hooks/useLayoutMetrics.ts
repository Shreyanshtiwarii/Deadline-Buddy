import { useWindowDimensions } from 'react-native';

/**
 * Breakpoints from DESIGN.md:
 *  - Compact  (< 600):  16px margins
 *  - Medium   (600-840): 24px margins
 *  - Expanded (> 840):  list content capped at 768px and centred
 */
export function useLayoutMetrics() {
  const { width, height } = useWindowDimensions();
  const margin = width >= 600 ? 24 : 16;
  return { width, height, margin, maxContentWidth: 768, isCompact: width < 600 };
}
