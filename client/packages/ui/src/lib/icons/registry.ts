import * as Lucide from './lucide';
import * as Iconsax from './iconsax';
import * as Brand from './brand';

export const iconRegistry = {
  lucide: Lucide,
  iconsax: Iconsax,
  brand: Brand,
} as const;

export type IconProvider = keyof typeof iconRegistry;
