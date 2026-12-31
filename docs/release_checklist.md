# Release checklist

## From an idea to the public game

1. **Build** on a branch, never on `main`: Cloudflare publishes every push to `main`.
2. **Check** it as below, set the new version in `package.json` and `package-lock.json`, write `docs/release_notes_vX.Y.Z.md`, commit, and don't push yet.
3. **Test copy:** `npm run deploy:beta`, then check https://hotrodryk-beta.pid1.space: `/.build-id` is your commit, the policy says `connect-src 'none'`,
   and one race of each new thing plays. Give the maintainer the address and what couldn't be tested (real phones, real controllers).
4. **Wait for the maintainer to say yes.** Fixes go to the test copy again, with the same version number.
5. **Promote:** `git merge --ff-only` the branch into `main`, push, `npm run deploy`, check the live game, tag, publish the release, then the website. The
   commit that was approved is the commit that goes out.

An urgent fix for the public game may skip the wait when the maintainer says so.

## Every release

1. `npm run check:private`, then read the whole diff.
2. Run the checks in [AGENTS.md](../AGENTS.md#checking-your-work) for what changed.
   Always run everything the `check` job in `.github/workflows/ci.yml` runs, `node tools/company.mjs` included, **before** the tag. 1.3.0 went out with that one
   failing (two simulated players were left alone on the road slightly too long; 1.4.0 fixed it).
3. If a track or car changed how it looks: `node tools/cards.mjs` for the track's photo, `node tools/film.mjs <url> tracks <track>` for its film, `... intro`
   if the intro shows it, then `node tools/press.mjs` for the README and website
   pictures. File names stay the same. Look at every picture: no real player's name, nothing in front of the car.
4. If a track or car was added, renamed or removed, update these lists. They are the only places outside the game that name or count them:
   - `README.md`: "The tracks", and the picture description and sentence under "The cars"
   - `game/index.html`: the two descriptions at the top (the second one says how many cars and tracks there are)
   - `.github/workflows/ci.yml`: the list of tracks to simulate, and the number of rows it expects (five for each)
   - `marketing/features.json`: the `tracks` and `cars` features, and `exhibits`
   - the website's `site.json`: `tiles` (one per track) and the FAQ
   - the release notes
5. **A release with something new in it always updates the README and the landing page too.** They are part of the release, not a follow-up. Add or change
   the entry in `marketing/features.json`, set `updated`, look for limits that are no longer true, then copy that file and `marketing/assets/` to the
   website, decide in its `site.json` where the feature shows, rebuild and put it live. The pid1.space projects list stays free of counts.

## First public release, v1.0.0

Only the maintainer runs these, in this order, from the top of the repository. Stop at the first thing that looks wrong.

**1. Set the address on public commits.** It applies to this repository only. Set `COMMIT_EMAIL` to the address the maintainer chose. It isn't
written here, because everyone who reads the history will see it for good.

```bash
git config --local user.email "$COMMIT_EMAIL"
git config --local user.email
```

Undo: `git config --local --unset user.email`

**2. Check.**

```bash
npm ci
npm run check:private
npm test
npm run build:site
npx wrangler whoami
npx wrangler deploy --dry-run
gh auth status
```

`check:private` can't recognize names. Point `PRIVATE_PATTERNS` at your own list, kept outside this repository. If `whoami` says you are signed out, run
`npx wrangler login`. Nothing here publishes anything, so there is nothing to undo.

**3. Make the first commit from a list you have read.**

```bash
git ls-files --others --exclude-standard > /tmp/hotrodryk-files.txt
less /tmp/hotrodryk-files.txt
git add --pathspec-from-file=/tmp/hotrodryk-files.txt
git status --short
git commit -m "Hot Rodryk 1.0"
git log -1 --format='%an <%ae>'
```

Undo, before step 4: `git update-ref -d HEAD`, then `git rm -r -q --cached .`. The files stay where they are.

**4. Create the public repository.** This publishes everything in the commit.

```bash
gh repo create pid1/hotrodryk --public --source . --remote origin --push \
  --description "A free racing game for kids. Dinosaurs, monster trucks, nitrous. No ads, nothing to buy." \
  --homepage https://hotrodryk.pid1.space
gh repo edit pid1/hotrodryk --enable-wiki=false --add-topic game,racing-game,kids,threejs,webgl,browser-game,vibe-coding,quiet-software
gh api -X PUT repos/pid1/hotrodryk/private-vulnerability-reporting
```

In the browser: Settings, General, Social preview, and upload `docs/media/social.jpg`.

Undo: `gh repo delete pid1/hotrodryk`, then `git remote remove origin`. Someone may already have a copy. If a key got out, replace the key.

**5. Put the game online,** within ten minutes of step 4. After that the fallback workflow tries to deploy too, and fails if its two secrets aren't set.

```bash
npm run deploy
```

This creates the Worker `hotrodryk` and the address hotrodryk-app.pid1.space. There is no database and there are no secrets to set up.

Undo: `npx wrangler delete` takes the game and its address down. For a later release, `npx wrangler rollback` brings the previous version back.

**6. Check the live game.**

```bash
U=https://hotrodryk-app.pid1.space
[ "$(curl -fsS $U/.build-id)" = "$(git rev-parse HEAD)" ] && echo "right version"
curl -fsSI $U/ | grep -i content-security-policy
for p in privacy licenses.txt robots.txt sitemap.xml llms.txt share.jpg; do curl -s -o /dev/null -w "$p %{http_code}\n" $U/$p; done
curl -s -o /dev/null -w "metrics %{http_code} (should be 404)\n" $U/metrics
node tools/boot.mjs $U/
gh run list --limit 5
```

The policy must say `connect-src 'none'`. Then play one race on a real phone, upright and sideways.

**7. Tag it and publish the release.**

```bash
git tag -a v1.0.0 -m "Hot Rodryk 1.0"
git push origin v1.0.0
node tools/build.mjs /tmp/hotrodryk-release
gh release create v1.0.0 /tmp/hotrodryk-release/hot-rodryk.html --verify-tag --title "Hot Rodryk 1.0" --notes-file docs/release_notes_v1.0.0.md
```

The attached file is the whole game for playing offline.

Undo: `gh release delete v1.0.0 --cleanup-tag`, then `git tag -d v1.0.0`.

**8. Publish the website** at hotrodryk.pid1.space from the website's own repository. Copy `marketing/features.json` and `marketing/assets/` there first, then
follow that repository's steps. Check that Play and the source link both work.

Undo: revert that commit and deploy the website again.
