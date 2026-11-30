import { defineConfig } from '@cucumber/cucumber';
import { playwright } from '@playwright/test';

export default defineConfig({
  default: {
    import: ['e2e/steps/**/*.ts'],
    require: ['e2e/support/**/*.ts'],
    publishQuiet: false,
  },
  parallelism: 1,
  timeout: 60000,
});
