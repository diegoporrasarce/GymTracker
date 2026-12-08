import { useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useAppTheme } from '@/theme';

function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  const to = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(f(5))}${to(f(3))}${to(f(1))}`.toUpperCase();
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return { h: 0, s: 0.6, v: 0.9 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

const HUES = ['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000'];

function Slider({
  value,
  onChange,
  colors,
}: {
  value: number;
  onChange: (v: number) => void;
  colors: string[];
}) {
  const [width, setWidth] = useState(1);
  const id = useMemo(() => `g${Math.random().toString(36).slice(2, 8)}`, []);
  const update = (x: number) => onChange(Math.max(0, Math.min(1, x / width)));
  const gesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => update(e.x))
    .onUpdate((e) => update(e.x));
  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.slider} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              {colors.map((c, i) => (
                <Stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx="16" fill={`url(#${id})`} />
        </Svg>
        <View pointerEvents="none" style={[styles.thumb, { left: value * width - 14 }]} />
      </View>
    </GestureDetector>
  );
}

/** Selector de color libre: tono, saturación y brillo (sin dependencias nativas extra). */
export function ColorPickerDialog({
  visible,
  initial,
  onDismiss,
  onSelect,
}: {
  visible: boolean;
  initial: string;
  onDismiss: () => void;
  onSelect: (hex: string) => void;
}) {
  const theme = useAppTheme();
  const start = hexToHsv(initial);
  const [h, setH] = useState(start.h);
  const [s, setS] = useState(start.s);
  const [v, setV] = useState(start.v);
  const color = hsvToHex(h, s, v);
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={{ backgroundColor: theme.colors.app.sheet }}>
        <Dialog.Title>Color personalizado</Dialog.Title>
        <Dialog.Content style={{ gap: 18 }}>
          <View style={[styles.preview, { backgroundColor: color }]}>
            <Text style={{ color: '#fff', fontWeight: '600', fontSize: 18 }}>{color}</Text>
          </View>
          <Text variant="labelLarge">Tono</Text>
          <Slider value={h / 360} onChange={(x) => setH(x * 360)} colors={HUES} />
          <Text variant="labelLarge">Saturación</Text>
          <Slider value={s} onChange={setS} colors={[hsvToHex(h, 0, v), hsvToHex(h, 1, v)]} />
          <Text variant="labelLarge">Brillo</Text>
          <Slider value={v} onChange={setV} colors={['#000000', hsvToHex(h, s, 1)]} />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancelar</Button>
          <Button onPress={() => onSelect(color)}>Aceptar</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  slider: { height: 32, borderRadius: 16, justifyContent: 'center' },
  thumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: 'transparent',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  preview: { height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
