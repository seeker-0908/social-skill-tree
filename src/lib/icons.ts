import React from 'react';
import {
  Dumbbell,
  Brain,
  Zap,
  Users,
  Flame,
  Swords,
  Trophy,
  ShoppingBag,
  Sparkles,
  Shield,
  Award,
  Crown,
  Heart,
  Coins,
  CheckCircle2,
  Plus,
  Trash2,
  AlertCircle,
  LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.FC<LucideProps>> = {
  STR: Dumbbell,
  INT: Brain,
  DEX: Zap,
  CHA: Users,
  WIL: Flame,
  dumbbell: Dumbbell,
  brain: Brain,
  zap: Zap,
  users: Users,
  flame: Flame,
  swords: Swords,
  trophy: Trophy,
  bag: ShoppingBag,
  sparkles: Sparkles,
  shield: Shield,
  award: Award,
  crown: Crown,
  heart: Heart,
  coins: Coins,
  check: CheckCircle2,
  plus: Plus,
  trash: Trash2,
};

/**
 * Resolves a string icon name to a Lucide React component with a fallback.
 */
export function resolveIcon(name: string, props: LucideProps = {}) {
  const IconComponent = ICON_MAP[name] || ICON_MAP[name.toUpperCase()] || AlertCircle;
  return React.createElement(IconComponent, { size: 20, ...props });
}
