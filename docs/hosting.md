# Hosting your own copy

`npm run build` writes `dist/hot-rodryk.html`, one file that works offline, and `dist/web`, for [your own network](measuring.md).

For the internet, use `npm run build:site`. It writes `build/site`: plain files that any static host can serve. The game needs no server code and no database.
On Cloudflare, `worker/films.js` hands out the films in pieces, because Safari won't play them otherwise; most other hosts do that by themselves.

The public copy is on Cloudflare. To put yours there, change the name and address in `wrangler.toml`, then:

```bash
npm run hosted
npm run deploy
```

The first command runs it on your own computer. The second publishes it. 

## The test copy

New work goes to a second address first, https://hotrodryk-beta.pid1.space, so it can be tried on real phones and computers before anybody else gets it.
It's the same build under `[env.beta]` in `wrangler.toml`, as its own Worker. Search engines are asked to stay away, but anyone with the address can open
it. Like the public game, it collects nothing.

```bash
npm run deploy:beta
```

That puts up whatever is on your computer, with no push and no tag. Commit first: the bottom of the settings sheet shows the version and the commit, and says
"+ changes" if something wasn't committed. The public game changes only when `main` is pushed, or with `npm run deploy`.
[The release checklist](release_checklist.md) has the steps from one to the other.

## Search and link previews

`marketing/features.json` holds the name, links and description that search
engines and link previews see.
