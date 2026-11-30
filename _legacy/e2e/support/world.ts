import { setWorldConstructor, World, IWorldOptions, Before, After } from '@cucumber/cucumber';
import { chromium, Browser, Page } from '@playwright/test';

class PlaywrightWorld extends World {
  browser!: Browser;
  page!: Page;

  constructor(options: IWorldOptions) {
    super(options);
  }

  async init() {
    this.browser = await chromium.launch({
      headless: true,
    });
    this.page = await this.browser.newPage();
    await this.page.setViewportSize({ width: 1440, height: 900 });
    await this.page.goto('http://localhost:3000');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async close() {
    await this.browser.close();
  }
}

setWorldConstructor(PlaywrightWorld);

Before(async function (this: PlaywrightWorld) {
  await this.init();
});

After(async function (this: PlaywrightWorld) {
  await this.close();
});
