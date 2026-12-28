import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet } from 'react-native';
import { Text } from './text';
import { TOUCH } from './tokens';

export interface Place {
  id: string;
  label: string;
}

/** The places of an app as words: the current one large, the others smaller, sliding sideways. */
export function Words({
  places,
  current,
  onSelect,
}: {
  places: readonly Place[];
  current: string;
  onSelect?: (id: string) => void;
}) {
  const row = useRef<ScrollViewInstance>(null);
  const offsets = useRef(new Map<string, number>());
  useEffect(() => {
    row.current?.scrollTo({ x: Math.max(0, (offsets.current.get(current) ?? 0) - 16) });
  }, [current]);
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {places.map((place) => (
        <Pressable
          key={place.id}
          onPress={() => onSelect?.(place.id)}
          onLayout={(event) => offsets.current.set(place.id, event.nativeEvent.layout.x)}
          accessibilityRole="tab"
          accessibilityState={{ selected: place.id === current }}
          style={styles.word}
        >
          <Text variant={place.id === current ? 'poster' : 'subtitle'}>{place.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: 20, paddingHorizontal: 16 },
  word: { minHeight: TOUCH, justifyContent: 'center' },
});
