import { Icon } from 'react-native-paper';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import type { Equipment } from '@/data/domain';

const MDI: Partial<Record<Equipment, string>> = {
  dumbbell: 'dumbbell',
  machine: 'cogs',
  plate: 'record-circle-outline',
  bench: 'bench',
  bodyweight: 'human',
  kettlebell: 'kettlebell',
  band: 'resistor',
  other: 'dots-horizontal',
};

/** Iconos de la barra de filtros (5-grupo-muscular.jpeg). Barra y polea dibujadas en SVG. */
export function EquipmentIcon({ type, size = 26, color }: { type: Equipment; size?: number; color: string }) {
  if (type === 'barbell') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Line x1="4" y1="20" x2="20" y2="4" stroke={color} strokeWidth={2} strokeLinecap="round" />
        <Rect x="3.2" y="14.6" width="3.2" height="6.4" rx="1" fill={color} transform="rotate(45 4.8 17.8)" />
        <Rect x="17.6" y="3" width="3.2" height="6.4" rx="1" fill={color} transform="rotate(45 19.2 6.2)" />
      </Svg>
    );
  }
  if (type === 'cable') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect x="3" y="2" width="3" height="20" rx="1" fill={color} />
        <Rect x="18" y="2" width="3" height="20" rx="1" fill={color} />
        <Circle cx="9" cy="5" r="1.8" fill="none" stroke={color} strokeWidth={1.6} />
        <Path d="M9 7 L9 15 M15 7 L15 13" stroke={color} strokeWidth={1.6} />
        <Circle cx="15" cy="5" r="1.8" fill="none" stroke={color} strokeWidth={1.6} />
        <Rect x="7.5" y="15" width="3" height="5" rx="0.8" fill={color} />
        <Path d="M13 13 L17 13" stroke={color} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  return <Icon source={MDI[type] ?? 'dumbbell'} size={size} color={color} />;
}
