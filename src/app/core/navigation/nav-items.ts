import type { IconName } from '../../shared/atoms/icon/icon';

export interface NavItem {
  /** Route path without a leading slash; '' is the dashboard. */
  readonly path: string;
  /** Short label for the rail. */
  readonly label: string;
  /** Page heading shown in the header and on the page. */
  readonly heading: string;
  readonly description: string;
  readonly icon: IconName;
  /** Heading the rail shows above the first item of each group. */
  readonly group?: 'Home' | 'Plan' | 'Tools';
}

/** Single source for the rail, the route titles and the dashboard tiles. */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    path: '',
    label: 'Dashboard',
    heading: 'Dashboard',
    description: 'Your money at a glance.',
    icon: 'dashboard',
    group: 'Home',
  },
  {
    path: 'profile',
    label: 'Profile',
    heading: 'Profile',
    description: 'Your income, savings, debts and goals.',
    icon: 'profile',
    group: 'Home',
  },
  {
    path: 'pay',
    label: 'Pay',
    heading: 'Pay',
    description: 'See what lands in your account after tax.',
    icon: 'pay',
    group: 'Home',
  },
  {
    path: 'ra',
    label: 'RA',
    heading: 'Retirement annuity',
    description: 'Explore retirement annuity contributions.',
    icon: 'ra',
    group: 'Plan',
  },
  {
    path: 'retire',
    label: 'Retire at 55',
    heading: 'Retire at 55',
    description: 'Check what an early retirement could look like.',
    icon: 'retire',
    group: 'Plan',
  },
  {
    path: 'budget',
    label: 'Budget',
    heading: 'Budget',
    description: 'Plan where each rand goes every month.',
    icon: 'budget',
    group: 'Plan',
  },
  {
    path: 'journey',
    label: 'Journey',
    heading: 'Journey',
    description: 'Follow your progress step by step.',
    icon: 'journey',
    group: 'Plan',
  },
  {
    path: 'plan',
    label: 'Plan',
    heading: 'Plan',
    description: 'Answer a few questions and get a step-by-step plan.',
    icon: 'plan',
    group: 'Plan',
  },
  {
    path: 'toolbox',
    label: 'Toolbox',
    heading: 'Toolbox',
    description: 'Small calculators: emergency fund, home loan, two-pot and TFSA.',
    icon: 'toolbox',
    group: 'Tools',
  },
];

export function navItem(path: string): NavItem {
  const item = NAV_ITEMS.find((candidate) => candidate.path === path);
  if (!item) {
    throw new Error(`Unknown nav path: ${path}`);
  }
  return item;
}
