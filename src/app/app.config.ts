import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { ThemeService } from './core/services/theme.service';
import { SESSION_STORAGE, browserSessionStorage } from './core/session/session-storage';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    { provide: SESSION_STORAGE, useFactory: browserSessionStorage },
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Create the theme service up front so data-theme is set before the shell paints.
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
  ],
};
