import { defineConfiguration } from '@cucumber/cucumber';
import { playwright } from '@playwright/test';

export default defineConfiguration({
  default: {
    imports: ['e2e/steps/**/*.ts'],
    plugins: [
      {
        name: 'playwright',
        options: {
          headless: true,
          viewport: { width: 1440, height: 900 },
        },
      },
    ],
    publishQuiet: false,
  },
  scenarioLevelOptions: {
    default: {
      parallel: false,
    },
  },
});
