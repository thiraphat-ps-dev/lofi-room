# Lofi Room: listening together (server)

A Cloudflare Worker with one Durable Object per room. A room is a private link; the object passes
on who is in it, which scene each person is in, waves and hearts, and the shared radio (a seed, a
mood and the moment it started). It keeps nothing once the last person leaves.

- Up to 12 people in a room; messages over 600 bytes close the socket; anything faster than one
  message every 150 ms is dropped.
- Only pages served from `https://thiraphat-ps-dev.github.io` or `localhost` may connect (the
  `ORIGINS` list in `src/index.js`).
- Uses the WebSocket Hibernation API, so an idle room costs nothing.

## Try it locally

```bash
npx wrangler dev --port 8787
```

Then open the page from a local server with `?together=ws://localhost:8787` added to the address
(the override only works on localhost).

## Deploy

Needs a Cloudflare account (Durable Objects with the SQLite backend are on the free plan).

```bash
npx wrangler deploy
```

Put the address it prints, as `wss://…workers.dev`, in `SERVER` at the top of `together.js`. Until
that is set, the page does not show the "Listen together" button at all.
