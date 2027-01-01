import { TestBed } from '@angular/core/testing';

import { provideTestData } from '../../testing/tax-data-fixtures';
import { PlanContextStore } from '../plan/plan-context.store';
import { SalaryInputsStore } from '../salary/salary-inputs.store';
import { ToolboxStore } from '../toolbox/toolbox.store';
import { DEFAULT_PROFILE, essentialOutgoings, sanitiseProfile } from './financial-profile';
import { FinancialProfileStore } from './financial-profile.store';

describe('sanitiseProfile', () => {
  const clean = (patch: unknown) => sanitiseProfile(patch, DEFAULT_PROFILE);

  it('clamps bounded fields and ignores unusable values', () => {
    const p = clean({ age: 5, retirementAge: 40.4, amount: -1, risk: 'wild', hasWill: 'yes' });
    expect(p.age).toBe(18);
    expect(p.retirementAge).toBe(55);
    expect(p.amount).toBe(30_000);
    expect(p.risk).toBe('balanced');
    expect(p.hasWill).toBe(false);
    expect(clean('nonsense')).toBe(DEFAULT_PROFILE);
  });

  it('keeps only well-formed debts and known goals', () => {
    const p = clean({
      debts: [{ id: 1, type: 'loan-shark', balance: 500, ratePercent: 900 }, { id: 1 }, 'x'],
      goals: ['buy-home', 'win-lotto'],
    });
    expect(p.debts).toEqual([
      { id: 1, type: 'other', balance: 500, ratePercent: 100, minimumMonthly: 0 },
    ]);
    expect(p.goals).toEqual(['buy-home']);
  });

  it('adds essentials, housing and debt minimums', () => {
    const p = clean({
      essentialsMonthly: 5_000,
      housingMonthly: 7_000,
      debts: [{ id: 1, minimumMonthly: 800 }],
    });
    expect(essentialOutgoings(p)).toBe(12_800);
  });
});

describe('one profile drives the pages', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideTestData({ today: '2026-12-01' })] });
    return {
      person: TestBed.inject(FinancialProfileStore),
      salary: TestBed.inject(SalaryInputsStore),
      plan: TestBed.inject(PlanContextStore),
      toolbox: TestBed.inject(ToolboxStore),
    };
  }

  it('changes Pay, RA, Retirement, Budget and the tools when the profile changes', () => {
    const app = setup();
    expect(app.plan.ra().contributionMonthly).toBe(2_000);

    app.person.update('income', { amount: 50_000 });
    app.person.update('retirement', { raMonthly: 3_000, raVested: 10_000, retirementAge: 60 });
    app.person.update('spending', { essentialsMonthly: 12_000, wantsMonthly: 4_000 });
    app.person.update('savings', { emergencyFund: 9_000 });

    expect(app.salary.inputs().amount).toBe(50_000);
    expect(app.salary.isExample()).toBe(false);
    expect(app.plan.ra()).toMatchObject({
      grossMonthly: 50_000,
      contributionMonthly: 3_000,
      startingBalance: 10_000,
      retirementAge: 60,
    });
    expect(app.plan.retire().retirementAge).toBe(60);
    expect(app.plan.budgetSettings().emergencySaved).toBe(9_000);
    const budget = app.plan.budgetEstimate();
    expect(budget?.ok && budget.summary.groups.find((g) => g.group === 'needs')?.amount).toBeCloseTo(
      12_000,
    );
    expect(app.toolbox.emergencyFundInputs()).toMatchObject({
      monthlyExpenses: 12_000,
      currentSavings: 9_000,
    });
    expect(app.plan.raWhatIf()).toBe(false);
    expect(app.plan.budgetWhatIf()).toBe(false);
  });

  it('keeps a page edit as a what-if that never reaches the profile or other pages', () => {
    const app = setup();
    app.person.update('income', { amount: 50_000 });

    app.salary.update({ amount: 80_000 });
    expect(app.salary.isWhatIf()).toBe(true);
    expect(app.person.profile().amount).toBe(50_000);
    expect(app.plan.ra().grossMonthly).toBe(50_000);

    app.plan.updateRa({ contributionMonthly: 9_000 });
    expect(app.plan.raWhatIf()).toBe(true);
    expect(app.person.profile().raMonthly).toBe(0);
    expect(app.plan.retire().contributionMonthly).toBe(0);

    app.salary.reset();
    app.plan.resetRa();
    expect(app.salary.inputs().amount).toBe(50_000);
    expect(app.plan.raWhatIf()).toBe(false);
  });

  it('does not call the same salary written yearly a what-if', () => {
    const app = setup();
    app.person.update('income', { amount: 50_000 });
    app.salary.setPeriod('annual');
    expect(app.salary.isWhatIf()).toBe(false);
  });
});
