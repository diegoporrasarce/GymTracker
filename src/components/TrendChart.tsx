import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { Text } from 'react-native-paper';

import { useAppTheme } from '@/theme';
import { formatNumber, formatShortDate } from '@/utils/format';

export type TrendPoint = { date: number; value: number };

type Props = {
  points: TrendPoint[];
  unit: string;
  height?: number;
};

/**
 * Gráfica de una sola serie (sin leyenda): línea de 2 px, marcadores de 8 px,
 * rejilla y ejes discretos, y cruceta con tooltip al arrastrar el dedo.
 */
export function TrendChart({ points, unit, height = 200 }: Props) {
  const theme = useAppTheme();
  const [width, setWidth] = useState(0);
  const color = theme.colors.app.chart;
  const axis = theme.colors.app.faded;

  if (points.length === 0) return null;

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // Eje Y ajustado a los datos (con margen) para que la progresión se vea.
  const pad = Math.max((max - min) * 0.15, max * 0.05, 1);
  const yMin = Math.max(0, Math.floor(min - pad));
  const yMax = Math.ceil(max + pad);
  const sections = 4;

  const yAxisWidth = 44;
  const plotWidth = Math.max(0, width - yAxisWidth - 24);
  const spacing = points.length > 1 ? plotWidth / (points.length - 1) : plotWidth;
  // Etiquetas del eje X selectivas: como mucho ~5.
  const labelEvery = Math.max(1, Math.ceil(points.length / 5));

  const data = points.map((p, i) => ({
    value: p.value - yMin,
    label: i % labelEvery === 0 ? formatShortDate(p.date) : '',
    date: p.date,
    real: p.value,
  }));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ minHeight: height + 40 }}>
      {width > 0 && (
        <LineChart
          data={data}
          height={height}
          width={plotWidth}
          adjustToWidth={false}
          spacing={spacing}
          initialSpacing={points.length > 1 ? 0 : plotWidth / 2}
          endSpacing={0}
          maxValue={yMax - yMin}
          noOfSections={sections}
          yAxisOffset={0}
          formatYLabel={(l) => formatNumber(Number(l) + yMin, 1)}
          yAxisLabelWidth={yAxisWidth}
          yAxisTextStyle={{ color: axis, fontSize: 11 }}
          xAxisLabelTextStyle={{ color: axis, fontSize: 10, width: 48, marginLeft: -12 }}
          yAxisColor="transparent"
          xAxisColor={theme.colors.app.handle}
          rulesColor={theme.colors.app.circle}
          rulesType="solid"
          color={color}
          thickness={2}
          dataPointsColor={color}
          dataPointsRadius={4}
          curved={false}
          areaChart
          startFillColor={color}
          endFillColor={color}
          startOpacity={0.14}
          endOpacity={0.01}
          isAnimated={false}
          pointerConfig={{
            pointerStripColor: axis,
            pointerStripWidth: 1,
            pointerColor: color,
            radius: 6,
            pointerLabelWidth: 120,
            pointerLabelHeight: 48,
            activatePointersOnLongPress: false,
            autoAdjustPointerLabelPosition: true,
            pointerLabelComponent: (items: { real: number; date: number }[]) => {
              const it = items[0];
              if (!it) return null;
              return (
                <View style={[styles.tooltip, { backgroundColor: theme.colors.inverseSurface }]}>
                  <Text style={{ color: theme.colors.inverseOnSurface, fontWeight: '600' }}>
                    {formatNumber(it.real, 1)} {unit}
                  </Text>
                  <Text style={{ color: theme.colors.inverseOnSurface, fontSize: 12 }}>{formatShortDate(it.date)}</Text>
                </View>
              );
            },
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tooltip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' },
});
