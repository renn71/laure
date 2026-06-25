import { useColorScheme } from 'react-native';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ClipboardList,
  Droplet,
  Eye,
  EyeOff,
  Filter,
  HeartPulse,
  HelpCircle,
  Home,
  Info,
  LayoutGrid,
  LogOut,
  Menu,
  type LucideIcon,
  type LucideProps,
  Package,
  Pencil,
  Plus,
  Scale,
  ScanLine,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Skull,
  Stethoscope,
  Thermometer,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Utensils,
  Warehouse,
  X,
} from 'lucide-react-native';

import { Colors } from '@/common/constants/theme';

export type IconName =
  | 'alert-triangle'
  | 'arrow-left'
  | 'arrow-right'
  | 'bell'
  | 'calendar'
  | 'camera'
  | 'check'
  | 'check-circle'
  | 'chevron-down'
  | 'chevron-right'
  | 'circle'
  | 'clipboard-list'
  | 'droplet'
  | 'eye'
  | 'eye-off'
  | 'filter'
  | 'heart-pulse'
  | 'help-circle'
  | 'home'
  | 'info'
  | 'layout-grid'
  | 'log-out'
  | 'menu'
  | 'package'
  | 'pencil'
  | 'plus'
  | 'scale'
  | 'scan-line'
  | 'search'
  | 'settings'
  | 'shield'
  | 'shopping-cart'
  | 'skull'
  | 'stethoscope'
  | 'thermometer'
  | 'trash'
  | 'trending-down'
  | 'trending-up'
  | 'users'
  | 'utensils'
  | 'warehouse'
  | 'x';

const ICONS: Record<IconName, LucideIcon> = {
  'alert-triangle': AlertTriangle,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  bell: Bell,
  calendar: Calendar,
  camera: Camera,
  check: Check,
  'check-circle': CheckCircle2,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  circle: Circle,
  'clipboard-list': ClipboardList,
  droplet: Droplet,
  eye: Eye,
  'eye-off': EyeOff,
  filter: Filter,
  'heart-pulse': HeartPulse,
  'help-circle': HelpCircle,
  home: Home,
  info: Info,
  'layout-grid': LayoutGrid,
  'log-out': LogOut,
  menu: Menu,
  package: Package,
  pencil: Pencil,
  plus: Plus,
  scale: Scale,
  'scan-line': ScanLine,
  search: Search,
  settings: Settings,
  shield: Shield,
  'shopping-cart': ShoppingCart,
  skull: Skull,
  stethoscope: Stethoscope,
  thermometer: Thermometer,
  trash: Trash2,
  'trending-down': TrendingDown,
  'trending-up': TrendingUp,
  users: Users,
  utensils: Utensils,
  warehouse: Warehouse,
  x: X,
};

export function Icon({
  name,
  size = 20,
  color,
  strokeWidth = 2,
  ...props
}: { name: IconName } & Omit<LucideProps, 'name'>) {
  const scheme = useColorScheme();
  const themeColors = Colors[scheme === 'unspecified' ? 'light' : scheme ?? 'light'];
  const Component = ICONS[name];
  return (
    <Component size={size} color={color ?? themeColors.text} strokeWidth={strokeWidth} {...props} />
  );
}
