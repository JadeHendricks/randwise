import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { FinancialProfileStore } from '../../core/profile/financial-profile.store';
import { PROFILE_SECTIONS } from '../../core/profile/profile-sections';
import { Button } from '../../shared/atoms/button/button';
import { Card } from '../../shared/atoms/card/card';
import { ProfileSection } from '../../shared/organisms/profile-section/profile-section';

/** Every section of the profile, for changing one thing. */
@Component({
  selector: 'rw-profile-page',
  imports: [Button, Card, ProfileSection, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="setup">
      <p class="setup__intro">
        Your profile is {{ store.completeness() }}% complete. Every page reads from it.
        <a rw-button variant="secondary" size="sm" routerLink="/start">Guided setup</a>
      </p>
      @for (section of sections; track section.id) {
        <rw-card padding="lg">
          <h2 class="setup__section-title">{{ section.title }}</h2>
          <p class="setup__intro">{{ section.intro }}</p>
          <rw-profile-section [section]="section" />
        </rw-card>
      }
    </div>
  `,
  styleUrl: '../start/setup.scss',
})
export class ProfilePage {
  protected readonly store = inject(FinancialProfileStore);
  protected readonly sections = PROFILE_SECTIONS;
}
