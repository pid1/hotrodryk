# Hosting your own copy

`npm run build` writes `dist/hot-rodryk.html`, one file that works offline, and `dist/web`, for [your own network](measuring.md).

For the internet, use `npm run build:site`. It writes `build/site`: plain files that any static host can serve. The game needs no server code and no database.

The public copy is on Cloudflare. To put yours there, change the name and address in `wrangler.toml`, then:

```bash
npm run hosted
npm run deploy
```

The first command runs it on your own computer. The second publishes it. `marketing/features.json` holds the name, links and description that search
engines and link previews see.
