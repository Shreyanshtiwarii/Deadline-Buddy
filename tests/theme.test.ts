import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alarmColors, darkColors, lightColors, type ColorTokens } from '@/theme/colors';

/** WCAG 2.x relative luminance / contrast ratio for opaque "#rrggbb" colours. */
function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MIN = 4.5;

/** Tokens that are used as text colour (Text color="…") on ordinary surfaces. */
const TEXT_TOKENS: (keyof ColorTokens)[] = ['onSurface', 'onSurfaceVariant', 'primaryAccent', 'secondary', 'tertiary', 'error', 'outline'];
/** Surfaces text is drawn on: screen background, cards, rows, chips and pills. */
const SURFACES: (keyof ColorTokens)[] = ['surface', 'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh'];
/** Foreground / background pairs that are designed to go together. */
const PAIRS: [keyof ColorTokens, keyof ColorTokens][] = [
  ['onSurface', 'surfaceVariant'],
  ['onSurfaceVariant', 'surfaceVariant'],
  ['onSurfaceVariant', 'surfaceContainerHighest'],
  ['inverseOnSurface', 'inverseSurface'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryContainer'],
  ['onPrimaryContainer', 'primaryContainer'],
  ['onPrimaryFixed', 'primaryFixed'],
  ['onPrimaryFixedVariant', 'primaryFixed'],
  ['onSecondaryContainer', 'secondaryContainer'],
  ['onSecondaryFixed', 'secondaryFixed'],
  ['onSecondaryFixedVariant', 'secondaryFixed'],
  ['onTertiary', 'tertiary'],
  ['onTertiaryContainer', 'tertiaryContainer'],
  ['onTertiaryFixed', 'tertiaryFixed'],
  ['onError', 'error'],
  ['onErrorContainer', 'errorContainer'],
];

for (const [name, theme] of [['light', lightColors], ['dark', darkColors]] as const) {
  test(`${name} theme: text tokens reach 4.5:1 on every surface`, () => {
    const failures: string[] = [];
    for (const t of TEXT_TOKENS) for (const s of SURFACES) {
      const r = contrast(theme[t], theme[s]);
      if (r < MIN) failures.push(`${t} ${theme[t]} on ${s} ${theme[s]} = ${r.toFixed(2)}`);
    }
    assert.deepEqual(failures, []);
  });

  test(`${name} theme: on-colour / container pairs reach 4.5:1`, () => {
    const failures: string[] = [];
    for (const [fg, bg] of PAIRS) {
      const r = contrast(theme[fg], theme[bg]);
      if (r < MIN) failures.push(`${fg} ${theme[fg]} on ${bg} ${theme[bg]} = ${r.toFixed(2)}`);
    }
    assert.deepEqual(failures, []);
  });
}

test('alarm screen (always dark): its text colours reach 4.5:1 on its background', () => {
  const failures = (['text', 'violetText', 'mutedText', 'outline'] as const)
    .map((k) => [k, contrast(alarmColors[k], alarmColors.background)] as const)
    .filter(([, r]) => r < MIN)
    .map(([k, r]) => `${k} = ${r.toFixed(2)}`);
  assert.deepEqual(failures, []);
});

test('the contrast helper itself is right (black/white = 21, same colour = 1)', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
  assert.ok(Math.abs(contrast('#767676', '#ffffff') - 4.54) < 0.02); // well-known AA threshold grey
});
