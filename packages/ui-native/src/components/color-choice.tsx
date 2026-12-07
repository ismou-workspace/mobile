import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from '../icons';
import { type PaletteColor, radius, space, useTheme } from '../theme/theme';

/** A colour of the palette, as a dot: a project's, beside its name. */
export function ColorDot({ color, size = 12 }: { color: PaletteColor; size?: number }) {
  const { palette } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.pill,
        backgroundColor: palette[color].solid,
      }}
    />
  );
}

/** One colour among some of the palette's, as swatches: the chosen one checked. */
export function ColorChoice<Color extends PaletteColor>({
  colors,
  value,
  onChange,
  labelOf,
}: {
  colors: readonly Color[];
  value: Color;
  onChange: (color: Color) => void;
  /** Each colour's name, for screen readers. */
  labelOf: (color: Color) => string;
}) {
  const { palette, ink } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.swatches}>
      {colors.map((color) => {
        const chosen = color === value;
        return (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={labelOf(color)}
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(color)}
            style={[styles.ring, { borderColor: chosen ? palette[color].solid : ink.panel }]}
          >
            <View style={[styles.swatch, { backgroundColor: palette[color].solid }]}>
              {chosen ? <Check size={18} color={palette[color].foreground} weight="bold" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  ring: { padding: 3, borderRadius: radius.pill, borderWidth: 2 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
