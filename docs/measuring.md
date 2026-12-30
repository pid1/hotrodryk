# Measuring performance on your own network

Real phones and tablets tell you more than a fast computer does. If you run the game yourself, it can report how smoothly it plays to a file on your
own computer.

This is only for copies you run. The public game and the single offline file don't contain it, and this project has no server that collects anything.

## Start it

```bash
npm run build
npm run lan
```

Open `http://<your computer's address>:8080` on a phone in the house and race. The readings are written to `telemetry/log.jsonl` on your computer, which
git ignores. Read them with:

```bash
npm run telemetry
npm run telemetry -- --watch
```

`npm run lan` starts with metrics **on** for every device that opens it, and says so in the terminal. That comes from the `--metrics-on` flag in
`package.json`. Take the flag out and each device sends nothing until someone turns it on.

## Turn it on or off, or send it elsewhere

Behind the gear, **Send performance metrics** switches it on or off for that device, and **Send metrics to** holds the address. It starts as the server the
page came from. Change it to use a collector on another computer, for example `http://localhost:8080/metrics` while you edit the game with `npm start`.

A link can do the same for one visit:

```
http://localhost:5180/?metrics=http://localhost:8080/metrics
```

`?metrics` alone means the server the page came from. The game shows the address on screen while it sends this way, and never saves it. Only `http://` and
`https://` addresses work.

## The collector

`node tools/serve.mjs [port] [folder] [host] --telemetry` serves the game and accepts reports at `/metrics`. It takes them from its own page and from pages
served by this computer or a home network, not from websites. It never gives a report back over the network. At 30 MB the file is set aside as
`log.jsonl.old`. It speaks plain http and has no login, so keep it on a network you trust.

## What a report holds

- frames per second, frame times, and where on the lap it stuttered
- picture quality and resolution, track and car
- how long each stage of loading took
- error messages from the game, with addresses cut down to a file name
- the kind of browser and system, without version numbers, and the graphics chip
- a random code that lasts for one visit

Never the player's name, anything typed, a location, or a code that follows a device from one visit to the next. The exact list is in
`game/js/metrics_schema.js`. Both the game and the collector drop anything that isn't on it.

Reports still describe the devices in your home. Don't commit them or paste them into an issue.
