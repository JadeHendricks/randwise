import { NetWorth, netWorth } from '../engine';
import { DEBT_TYPES, FinancialProfile, raBalance } from './financial-profile';

/** The profile's balance sheet. */
export function netWorthOf(p: FinancialProfile): NetWorth {
  const owed = (type: string) =>
    p.debts.filter((d) => d.type === type).reduce((sum, d) => sum + d.balance, 0);
  return netWorth(
    [
      { label: 'Property', value: p.homeStatus === 'own' ? p.propertyValue : 0 },
      { label: 'Retirement annuity', value: raBalance(p) },
      { label: 'Tax-free savings', value: p.tfsaBalance },
      { label: 'Emergency savings', value: p.emergencyFund },
      { label: 'Other investments', value: p.otherInvestments },
    ],
    [
      { label: 'Home loan', value: p.homeStatus === 'own' ? p.bondBalance : 0 },
      ...DEBT_TYPES.map((type) => ({ label: type.label, value: owed(type.value) })),
    ],
  );
}
