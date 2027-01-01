import { Injectable, computed, inject, signal } from '@angular/core';

import { isRecord } from '../session/restore';
import { SessionState } from '../session/session-state';
import { DEFAULT_PROFILE, FinancialProfile, sanitiseProfile } from './financial-profile';
import { PROFILE_SECTIONS, SectionId } from './profile-sections';

/** The one financial profile every page reads. Kept for the tab's session. */
@Injectable({ providedIn: 'root' })
export class FinancialProfileStore {
  private readonly session = inject(SessionState);
  private readonly saved = this.session.read('profile');
  private readonly state = signal<FinancialProfile>(
    sanitiseProfile(this.saved?.['profile'], DEFAULT_PROFILE),
  );
  private readonly doneState = signal<readonly SectionId[]>(restoreSections(this.saved?.['done']));

  readonly profile = this.state.asReadonly();
  /** Sections the person has filled in or confirmed. */
  readonly done = this.doneState.asReadonly();
  /** Until then, every page shows its own example figures. */
  readonly isSetUp = computed(() => this.doneState().length > 0);
  readonly completeness = computed(() =>
    Math.round((this.doneState().length / PROFILE_SECTIONS.length) * 100),
  );

  constructor() {
    this.session.keep('profile', () =>
      this.isSetUp() || this.state() !== DEFAULT_PROFILE
        ? { profile: this.state(), done: this.doneState() }
        : null,
    );
  }

  /** An edit in `section`, which also counts as filling it in. */
  update(section: SectionId, patch: Partial<FinancialProfile>): void {
    this.state.update((current) => sanitiseProfile(patch, current));
    this.confirm(section);
  }

  /** Accepts a section as it stands. */
  confirm(section: SectionId): void {
    if (!this.doneState().includes(section)) this.doneState.update((all) => [...all, section]);
  }

  /** Starts the profile from figures already typed elsewhere, without counting them as done. */
  seed(patch: Partial<FinancialProfile>): void {
    if (!this.isSetUp()) this.state.update((current) => sanitiseProfile(patch, current));
  }
}

function restoreSections(value: unknown): readonly SectionId[] {
  return Array.isArray(value) && value.every((item) => !isRecord(item))
    ? PROFILE_SECTIONS.map((section) => section.id).filter((id) => value.includes(id))
    : [];
}
