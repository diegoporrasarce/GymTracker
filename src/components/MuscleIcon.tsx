import { memo } from 'react';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

import type { MuscleGroup } from '@/data/domain';
import { useAppTheme } from '@/theme';

type Props = { group: MuscleGroup; size?: number };

/**
 * Siluetas propias de línea simple con el músculo resaltado en azul (4-anadir-ejercicio.jpeg).
 * viewBox 64×64. Tres plantillas: torso frontal, torso dorsal y piernas.
 */
function MuscleIconBase({ group, size = 56 }: Props) {
  const theme = useAppTheme();
  const stroke = theme.colors.app.outline;
  const fill = theme.colors.app.muscle;
  const line = {
    stroke,
    strokeWidth: 2,
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  const frontTorso = (
    <G {...line}>
      <Ellipse cx="32" cy="12" rx="5.5" ry="6.5" />
      <Path d="M29 18.5 L29 21.5 M35 18.5 L35 21.5" />
      <Path d="M29 21.5 C23 22 17 23 14 27 C12 30 11 37 10 44" />
      <Path d="M35 21.5 C41 22 47 23 50 27 C52 30 53 37 54 44" />
      <Path d="M19 31 L16 46 M45 31 L48 46" />
      <Path d="M20 30 C20 40 21 48 22 56 M44 30 C44 40 43 48 42 56" />
      <Path d="M24 33 C28 35 36 35 40 33" />
    </G>
  );

  const backTorso = (
    <G {...line}>
      <Ellipse cx="32" cy="12" rx="5.5" ry="6.5" />
      <Path d="M29 18.5 L29 21.5 M35 18.5 L35 21.5" />
      <Path d="M29 21.5 C23 22 17 23 14 27 C12 30 11 37 10 44" />
      <Path d="M35 21.5 C41 22 47 23 50 27 C52 30 53 37 54 44" />
      <Path d="M19 31 L16 46 M45 31 L48 46" />
      <Path d="M20 30 C20 40 21 48 22 56 M44 30 C44 40 43 48 42 56" />
      <Path d="M32 22 L32 54" />
    </G>
  );

  const legs = (
    <G {...line}>
      <Path d="M18 6 L46 6" />
      <Path d="M18 6 C16 16 16 26 18 36 C19 44 20 50 21 60" />
      <Path d="M46 6 C48 16 48 26 46 36 C45 44 44 50 43 60" />
      <Path d="M31 20 C30 30 29 40 28 60 M33 20 C34 30 35 40 36 60" />
      <Path d="M31 20 L33 20" />
    </G>
  );

  let base = frontTorso;
  let highlight: React.ReactNode = null;

  switch (group) {
    case 'traps':
      base = backTorso;
      highlight = <Path d="M29 20 L21 24 L32 34 L43 24 L35 20 Z" fill={fill} />;
      break;
    case 'shoulders':
      highlight = (
        <>
          <Ellipse cx="16.5" cy="27" rx="6" ry="4.6" fill={fill} transform="rotate(-25 16.5 27)" />
          <Ellipse cx="47.5" cy="27" rx="6" ry="4.6" fill={fill} transform="rotate(25 47.5 27)" />
        </>
      );
      break;
    case 'chest':
      highlight = (
        <>
          <Ellipse cx="26" cy="29.5" rx="7" ry="5.5" fill={fill} />
          <Ellipse cx="38" cy="29.5" rx="7" ry="5.5" fill={fill} />
        </>
      );
      break;
    case 'triceps':
      base = backTorso;
      highlight = (
        <>
          <Ellipse cx="14.5" cy="35" rx="3.4" ry="6.5" fill={fill} transform="rotate(12 14.5 35)" />
          <Ellipse cx="49.5" cy="35" rx="3.4" ry="6.5" fill={fill} transform="rotate(-12 49.5 35)" />
        </>
      );
      break;
    case 'biceps':
      highlight = (
        <>
          <Ellipse cx="15" cy="35" rx="3.6" ry="6.5" fill={fill} transform="rotate(12 15 35)" />
          <Ellipse cx="49" cy="35" rx="3.6" ry="6.5" fill={fill} transform="rotate(-12 49 35)" />
        </>
      );
      break;
    case 'forearms':
      highlight = (
        <>
          <Ellipse cx="12.3" cy="45" rx="3" ry="6" fill={fill} transform="rotate(8 12.3 45)" />
          <Ellipse cx="51.7" cy="45" rx="3" ry="6" fill={fill} transform="rotate(-8 51.7 45)" />
        </>
      );
      break;
    case 'abs':
      highlight = <Rect x="25.5" y="35.5" width="13" height="18" rx="3" fill={fill} />;
      break;
    case 'back':
      base = backTorso;
      highlight = (
        <>
          <Path d="M21 27 L31 29 L31 44 L23 40 Z" fill={fill} />
          <Path d="M43 27 L33 29 L33 44 L41 40 Z" fill={fill} />
        </>
      );
      break;
    case 'lowerBack':
      base = backTorso;
      highlight = <Rect x="26" y="44" width="12" height="10" rx="2.5" fill={fill} />;
      break;
    case 'glutes':
      base = legs;
      highlight = (
        <>
          <Ellipse cx="25" cy="14" rx="6.5" ry="6" fill={fill} />
          <Ellipse cx="39" cy="14" rx="6.5" ry="6" fill={fill} />
        </>
      );
      break;
    case 'quads':
      base = legs;
      highlight = (
        <>
          <Ellipse cx="24" cy="29" rx="4.2" ry="9" fill={fill} />
          <Ellipse cx="40" cy="29" rx="4.2" ry="9" fill={fill} />
        </>
      );
      break;
    case 'hamstrings':
      base = legs;
      highlight = (
        <>
          <Ellipse cx="24" cy="31" rx="3.4" ry="8.5" fill={fill} />
          <Ellipse cx="40" cy="31" rx="3.4" ry="8.5" fill={fill} />
          {/* Pliegue glúteo: vista dorsal */}
          <Path d="M19 18 C24 21 29 21 31 19 M45 18 C40 21 35 21 33 19" stroke={stroke} strokeWidth={2} fill="none" />
        </>
      );
      break;
    case 'adductors':
      base = legs;
      highlight = (
        <>
          <Ellipse cx="28.6" cy="27" rx="2" ry="6.5" fill={fill} />
          <Ellipse cx="35.4" cy="27" rx="2" ry="6.5" fill={fill} />
        </>
      );
      break;
    case 'calves':
      base = legs;
      highlight = (
        <>
          <Ellipse cx="23" cy="49" rx="3" ry="6" fill={fill} />
          <Ellipse cx="41" cy="49" rx="3" ry="6" fill={fill} />
        </>
      );
      break;
    case 'cardio':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Path
            d="M32 52 C18 42 10 34 10 24 C10 17 15 12 22 12 C26.5 12 30 14.5 32 18 C34 14.5 37.5 12 42 12 C49 12 54 17 54 24 C54 34 46 42 32 52 Z"
            fill={fill}
          />
          <Path
            d="M12 32 L24 32 L28 24 L33 40 L37 30 L52 30"
            stroke="#FFFFFF"
            strokeWidth={2.4}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </Svg>
      );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {highlight}
      {base}
    </Svg>
  );
}

export const MuscleIcon = memo(MuscleIconBase);
