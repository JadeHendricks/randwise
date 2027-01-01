import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { LiveDataService } from './core/data/live-data.service';
import { ThemeService } from './core/services/theme.service';
import { SESSION_STORAGE, browserSessionStorage } from './core/session/session-storage';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    { provide: SESSION_STORAGE, useFactory: browserSessionStorage },
    provideHttpClient(withFetch()),
    // Not awaited: the page renders on the bundled data and switches when the answer arrives.
    provideAppInitializer(() => {
      void inject(LiveDataService).load();
    }),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Create the theme service up front so data-theme is set before the shell paints.
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
  ],
};
