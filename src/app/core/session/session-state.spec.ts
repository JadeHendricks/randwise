import { TestBed } from '@angular/core/testing';

import { appConfig } from '../../app.config';
import { provideTestData } from '../../testing/tax-data-fixtures';
import { PlanBuilderStore } from '../plan/plan-builder.store';
import { PlanContextStore } from '../plan/plan-context.store';
import { SalaryInputsStore } from '../salary/salary-inputs.store';
import { DEFAULT_SALARY_INPUTS } from '../salary/salary-inputs';
import { ThemeService } from '../services/theme.service';
import { ToolboxStore } from '../toolbox/toolbox.store';
import { RELOAD_PAGE, SESSION_STORAGE, STATE_KEY, THEME_KEY } from './session-storage';
import { SessionState } from './session-state';

describe('session persistence', () => {
  const reload = vi.fn();

  /** A fresh app (new injector), reading whatever the last one left in sessionStorage. */
  function boot() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTestData({ today: '2026-11-26' }),
        { provide: SESSION_STORAGE, useValue: window.sessionStorage },
        { provide: RELOAD_PAGE, useValue: reload },
      ],
    });
    return {
      session: TestBed.inject(SessionState),
      salary: TestBed.inject(SalaryInputsStore),
      plan: TestBed.inject(PlanContextStore),
      builder: TestBed.inject(PlanBuilderStore),
      toolbox: TestBed.inject(ToolboxStore),
    };
  }

  /** Runs the save effects and writes without waiting for the debounce. */
  function save(): void {
    TestBed.tick();
    TestBed.inject(SessionState).flush();
  }

  beforeEach(() => {
    sessionStorage.clear();
    reload.mockClear();
  });
  afterEach(() => sessionStorage.clear());

  it('restores every store after a reload', () => {
    const first = boot();
    first.salary.update({ amount: 45_000, age: 41 });
    first.plan.updateRa({ contributionMonthly: 3_500 });
    first.plan.updateRetire({ goalNetMonthly: 40_000 });
    first.plan.updateJourney({ tfsaTopUpMonthly: 2_500 });
    first.plan.updateBudgetSettings({ emergencySaved: 12_000 });
    first.plan.setBudgetAmount('housing', 9_000);
    first.builder.update({ goal: 'build-tfsa', tfsaTarget: 250_000 });
    first.builder.next();
    first.toolbox.updateEmergencyFund({ currentSavings: 7_000 });
    first.toolbox.updateHomeLoan({ deposit: 100_000 });
    first.toolbox.updateTwoPot({ withdrawal: 15_000 });
    first.toolbox.updateInvestment({ years: 22 });
    save();

    const next = boot();
    expect(next.salary.inputs().amount).toBe(45_000);
    expect(next.salary.inputs().age).toBe(41);
    expect(next.salary.isExample()).toBe(false);
    expect(next.plan.ra().contributionMonthly).toBe(3_500);
    expect(next.plan.ra().grossMonthly).toBe(45_000);
    expect(next.plan.retire().goalNetMonthly).toBe(40_000);
    expect(next.plan.journey().tfsaTopUpMonthly).toBe(2_500);
    expect(next.plan.budgetSettings().emergencySaved).toBe(12_000);
    const estimate = next.plan.budgetEstimate();
    expect(estimate?.ok && estimate.categories.find((c) => c.id === 'housing')?.amount).toBe(9_000);
    expect(next.builder.answers().goal).toBe('build-tfsa');
    expect(next.builder.answers().tfsaTarget).toBe(250_000);
    expect(next.builder.position()).toBe(1);
    expect(next.toolbox.emergencyFundInputs().currentSavings).toBe(7_000);
    expect(next.toolbox.homeLoanInputs().deposit).toBe(100_000);
    expect(next.toolbox.homeLoanInputs().grossMonthly).toBe(45_000);
    expect(next.toolbox.twoPotInputs().withdrawal).toBe(15_000);
    expect(next.toolbox.investmentInputs().years).toBe(22);
  });

  it('keeps "From ..." and Undo working after a reload, and accepts a new send', () => {
    const first = boot();
    first.salary.update({ amount: 50_000 });
    first.plan.sendFromSalary('ra');
    first.plan.updateRa({ grossMonthly: 60_000 });
    save();

    const next = boot();
    expect(next.plan.raFrom()).toBe('salary');
    expect(next.plan.ra().grossMonthly).toBe(60_000);
    next.plan.undoRa();
    expect(next.plan.raFrom()).toBeNull();
    next.plan.sendFromSalary('ra');
    expect(next.plan.raFrom()).toBe('salary');
    expect(next.plan.ra().grossMonthly).toBe(50_000);
  });

  it('stores nothing for figures that were never touched', () => {
    boot();
    save();
    expect(JSON.parse(sessionStorage.getItem(STATE_KEY) ?? '{"sections":{}}').sections).toEqual({});
  });

  it.each([
    ['not JSON', '{oops'],
    ['an old version', JSON.stringify({ version: 0, sections: { salary: { amount: 1 } } })],
    ['the wrong shape', JSON.stringify([1, 2, 3])],
  ])('falls back to defaults when the saved state is %s', (_, raw) => {
    sessionStorage.setItem(STATE_KEY, raw);
    const app = boot();
    expect(app.salary.inputs()).toEqual(DEFAULT_SALARY_INPUTS);
    expect(app.salary.isExample()).toBe(true);
  });

  it('drops bad values field by field', () => {
    sessionStorage.setItem(
      STATE_KEY,
      JSON.stringify({
        version: 1,
        sections: {
          salary: { inputs: { amount: 'lots', age: 5 } },
          ra: { plan: { contributionMonthly: -1 }, planEdited: true, profile: 'x', from: 'evil' },
          budget: { categories: [{ id: 'x' }], presetId: 'nope', edited: true },
          journey: null,
          planBuilder: { answers: { goal: 'nope' }, position: 99 },
          toolbox: { homeLoan: { deposit: 'x', termYears: 10 }, twoPot: 7 },
        },
      }),
    );
    const app = boot();
    expect(app.salary.inputs().amount).toBe(30_000);
    expect(app.salary.inputs().age).toBe(18);
    expect(app.plan.ra().contributionMonthly).toBe(2_000);
    expect(app.plan.raFrom()).toBeNull();
    expect(app.plan.budgetPresetId()).toBe('50-30-20');
    expect(app.plan.budgetEstimate()?.ok).toBe(true);
    expect(app.builder.answers().goal).toBeNull();
    expect(app.builder.position()).toBeLessThanOrEqual(app.builder.questions().length);
    expect(app.toolbox.homeLoanInputs().deposit).toBe(0);
    expect(app.toolbox.homeLoanInputs().termYears).toBe(10);
  });

  it('clearing wipes the figures and theme, writes nothing more and reloads', () => {
    const app = boot();
    app.salary.update({ amount: 45_000 });
    TestBed.inject(ThemeService).setPreference('dark');
    save();
    expect(sessionStorage.length).toBe(2);

    app.session.clear();
    app.salary.update({ amount: 99_000 });
    save();

    expect(sessionStorage.getItem(STATE_KEY)).toBeNull();
    expect(sessionStorage.getItem(THEME_KEY)).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('remembers the theme', () => {
    boot();
    TestBed.inject(ThemeService).setPreference('dark');
    boot();
    expect(TestBed.inject(ThemeService).preference()).toBe('dark');
  });

  it('the app provides the real sessionStorage', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: appConfig.providers });
    expect(TestBed.inject(SESSION_STORAGE)).toBe(window.sessionStorage);
  });
});
