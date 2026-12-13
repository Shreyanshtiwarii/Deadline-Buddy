import React from 'react';
import { Platform, StyleProp, Text, TextStyle } from 'react-native';
import iconMap from './iconMap.json';

export type IconName = keyof typeof iconMap;

type Props = {
  name: IconName;
  size?: number;
  color: string;
  /** Use the filled Material Symbols variant (`FILL` 1), as in several Stitch icons. */
  filled?: boolean;
  style?: StyleProp<TextStyle>;
};

/**
 * Material Symbols Outlined – the exact icon set used by the Stitch designs.
 * Glyphs are addressed by codepoint (see scripts/generate-icon-map.py) so they render
 * identically on iOS, Android and web without relying on font ligatures.
 */
export function Icon({ name, size = 24, color, filled = false, style }: Props) {
  const cp = iconMap[name];
  return (
    <Text
      allowFontScaling={false}
      selectable={false}
      accessible={false}
      style={[
        {
          fontFamily: filled ? 'MaterialSymbolsFilled' : 'MaterialSymbolsOutlined',
          fontSize: size,
          lineHeight: size,
          width: size,
          height: size,
          color,
          textAlign: 'center',
          fontWeight: 'normal',
          fontStyle: 'normal',
          includeFontPadding: false,
          ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : null),
        },
        style,
      ]}
    >
      {String.fromCodePoint(cp)}
    </Text>
  );
}
