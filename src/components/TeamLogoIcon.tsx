import {
  Anchor,
  Compass,
  Crown,
  Diamond,
  Flame,
  Hexagon,
  Shield,
  Star,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { TeamLogoId } from '../types/tournament';

interface TeamLogoIconProps {
  logo: TeamLogoId;
  colorHex: string;
  size?: number;
}

export function TeamLogoIcon({ logo, colorHex, size = 18 }: TeamLogoIconProps) {
  const commonProps = {
    size,
    strokeWidth: 2,
    style: { color: colorHex },
  };

  switch (logo) {
    case 'crown':
      return <Crown {...commonProps} />;
    case 'flame':
      return <Flame {...commonProps} />;
    case 'bolt':
      return <Zap {...commonProps} />;
    case 'star':
      return <Star {...commonProps} />;
    case 'swords':
      return <Swords {...commonProps} />;
    case 'compass':
      return <Compass {...commonProps} />;
    case 'diamond':
      return <Diamond {...commonProps} />;
    case 'trophy':
      return <Trophy {...commonProps} />;
    case 'target':
      return <Target {...commonProps} />;
    case 'anchor':
      return <Anchor {...commonProps} />;
    case 'hexagon':
      return <Hexagon {...commonProps} />;
    case 'shield':
    default:
      return <Shield {...commonProps} />;
  }
}
