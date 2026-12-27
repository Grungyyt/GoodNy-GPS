import {
  Ban,
  Car,
  CircleAlert,
  CircleDot,
  Construction,
  Fuel,
  Shield,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type { ReportType } from '../types';

const REPORT_ICONS: Record<ReportType, LucideIcon> = {
  jam: Car,
  police: Shield,
  accident: TriangleAlert,
  hazard: CircleAlert,
  construction: Construction,
  closure: Ban,
  pothole: CircleDot,
  fuel: Fuel,
};

interface ReportIconProps {
  type: ReportType;
  size?: number;
  strokeWidth?: number;
}

export function ReportIcon({ type, size = 18, strokeWidth = 2.2 }: ReportIconProps) {
  const Icon = REPORT_ICONS[type];
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
