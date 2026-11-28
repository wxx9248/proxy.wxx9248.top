# proxy.wxx9248.top

The landing page of proxy.wxx9248.top.

## Commands

| Command             | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `pnpm install`      | Install dependencies                                                 |
| `pnpm dev`          | Start the dev server                                                 |
| `pnpm build`        | Lint, type check and build to `dist/`. Fails if any step fails       |
| `pnpm preview`      | Serve `dist/` as Cloudflare will (`wrangler dev`)                    |
| `pnpm test`         | Unit tests (Vitest), WebGL tests (Vitest browser mode), then browser |
|                     | tests (Playwright)                                                   |
| `pnpm test:unit`    | Unit tests and the route check; the route check reads `dist/`        |
| `pnpm test:browser` | The WebGL solver and renderer in headless Chromium                   |
| `pnpm lint:fix`     | Fix what ESLint can fix                                              |
| `pnpm format`       | Format everything with Prettier                                      |

The browser tests need Chromium: `pnpm exec playwright install chromium`.
