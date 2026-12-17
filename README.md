# Strangerly

One-on-one text and video chat without accounts. Start a random conversation,
skip to another partner, or share a private room code with a friend.

## How it works

| Feature | Connection |
| --- | --- |
| Random text | A Cloudflare Worker routes WebSockets at `/match` to a Durable Object that pairs waiting clients and forwards encrypted messages. |
| Private rooms | PeerJS and WebRTC connect a host and one guest. An invite such as `/chat/#room=ABCD2345` fills the form. The guest confirms before joining. |
| Video | PeerJS and WebRTC use temporary media connections. Both participants must opt in to upgrade a text chat. |
| Same-browser fallback | If PeerJS text negotiation stalls, two tabs can use a BroadcastChannel scoped to their offer. The UI labels this connection “Other tab”. |

The Worker serves the exported Next.js site and the matching endpoint on the
same origin. One Durable Object called `text-v1` coordinates the random text
queue. A match requires two available people using the same queue and mode.

## Set up a local copy

Install Node.js 24 with npm. For a first checkout, run:

```sh
git clone https://github.com/ShouryaWired/strangerly.git
cd strangerly
npm ci
```

If you already have the repository, open its root folder and run `npm ci`
when installing dependencies or after the lockfile changes.

## Test and preview

```sh
npm test && npm run lint
NEXT_PUBLIC_MATCH_URL=/match npm run build && npx wrangler@4 dev
```

Open the local URL printed by Wrangler in two browser profiles. Use localhost
for browser crypto and camera permissions. Stop the preview with Ctrl+C.
Rebuild after editing the frontend to refresh the exported files.

For quick UI edits, `npm run dev` starts Next.js on port 3000. Without
`NEXT_PUBLIC_MATCH_URL`, random text uses the separate PeerJS queue.
Neither Next.js dev nor the Python static preview (`npm start`) runs the
Cloudflare matching endpoint.

## Publish a release

GitHub stores source history. Cloudflare runs the built website and Worker.
For manual releases, run these commands from the repository root.

1. Run the tests and lint checks above. Review changes with `git status`.
   Stage the files you changed and check `git diff --cached`. For a README edit:

   ```sh
   git add README.md
   git commit -m "Update project documentation"
   git push origin main
   ```

2. Check the Cloudflare account with `npx wrangler@4 whoami`. If needed,
   sign in with `npx wrangler@4 login`. Check that `git status --short`
   is empty so the deployment label matches the source.

3. Build and deploy to the existing `strangerly` Worker:

   ```sh
   NEXT_PUBLIC_MATCH_URL=/match npm run build && npx wrangler@4 deploy --message "Git $(git rev-parse --short HEAD)"
   ```

   Next.js embeds `/match` in the browser bundle and writes the site to
   `out/`. The shell runs Wrangler only after a successful build. Wrangler
   reads `wrangler.jsonc` and publishes the assets, Worker and Durable Object
   configuration. Deploying alone reuses whatever is already in `out/`.

4. Compare the local commit, GitHub branch and active Cloudflare release:

   ```sh
   git rev-parse HEAD
   git ls-remote origin refs/heads/main
   npx wrangler@4 deployments list
   ```

   The first two hashes should match. Look for the short Git hash in the
   active Worker version message. Cloudflare also generates its own version ID.

For automatic releases, connect the existing Worker to GitHub under
**Settings → Builds**. Use branch `main`, the repository root, Node 24,
build command `npm test && npm run lint && npm run build`, build variable
`NEXT_PUBLIC_MATCH_URL=/match`, and deploy command `npx wrangler@4 deploy`.
Once automatic deployment is enabled, check the build after pushing and
avoid deploying the same change manually.

## Activity dashboard

Build with `NEXT_PUBLIC_MATCH_URL=/match`. The Worker serves `/admin/` and
`/admin/data` behind HTTP Basic authentication. Set **ADMIN_PASSWORD** as
a **runtime secret** on the strangerly Worker. Use 24–128 printable ASCII
characters without spaces, ideally 32 random bytes encoded in hex. Never
use a NEXT_PUBLIC variable or commit credentials. For local Wrangler only,
put `ADMIN_PASSWORD=<local password>` in the ignored `.dev.vars` file.

Open `/admin/` over HTTPS and sign in as `admin`. Without a valid secret,
the dashboard returns 503. Use a private window and close it to clear
cached credentials. The public counter works independently. The v2 migration
adds the Activity Durable Object with its own SQLite storage. No D1 setup
is required. The Next.js dev server alone does not serve these routes.

- The dashboard refreshes every five seconds. Home and chat tabs send
  activity changes and a heartbeat every 15 seconds. Inactive connections
  expire after roughly a minute. Multiple tabs count separately.
- The public counter receives only tab and random search totals.
  The admin view adds temporary labels, state and elapsed time.
- Only hourly totals persist for about 31 days. Times use IST.
  Browser estimates rely on local storage. Reloads, reconnects, blocked
  storage, bots and tab suspension can affect estimates. Treat these
  client-reported counts as approximate, never as billing or audit data.
- Blocks count local block actions. There is no report inbox. Check
  Worker errors, infrastructure usage and charges separately in Cloudflare.

## Configuration

| Build variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_MATCH_URL` | Use `/match` for the bundled Worker or an absolute secure WebSocket URL for a separate relay. Leaving this unset selects PeerJS. |
| `NEXT_PUBLIC_SITE_URL` | Set the public HTTPS origin for link preview metadata. Invite links use the current browser origin. |
| `NEXT_PUBLIC_ICE_SERVERS_URL` | Optional public HTTPS endpoint for temporary TURN credentials on restrictive networks. |

Rebuild after changing these values. They are visible to visitors. Keep provider
secrets out of the frontend and Git. The Worker accepts its own origin and the
additional origin specified by `CHAT_ORIGIN` in `wrangler.jsonc`.

The ICE endpoint can return an array or an object with an `iceServers` array.
Use short-lived credentials and rate-limit the endpoint. Example response:

```json
{
  "iceServers": [
    { "urls": "stun:relay.example:3478" },
    {
      "urls": "turns:relay.example:443?transport=tcp",
      "username": "temporary-user",
      "credential": "temporary-password"
    }
  ]
}
```

The repository provides no TURN server. If credentials are unavailable,
PeerJS defaults apply. Video and cross-device private rooms can still fail
when the network blocks direct connections.

## Verification checklist

- On an isolated preview, start two random text searches. Confirm that
  `/match` upgrades to WebSocket (HTTP 101), then test typing, messages in
  both directions, Skip and Leave.
- Cancel a search while offline. Reconnecting should leave the user idle.
- Test private invitations across different networks. A same-browser fallback
  does not verify cross-device WebRTC.
- Decline a video invite and check text still works. On test devices, accept
  a fresh invite and confirm Stop video releases the camera and microphone.

Automated tests use simulated sockets, real Web Crypto, an in-memory PeerJS
broker and fake media tracks. They do not measure production network latency.

## Privacy and limits

Random relay chats use fresh P-256 ECDH keys and AES-GCM. The key exchange
does not verify identity and relies on the matching service. The relay sees
routing metadata and forwards encrypted frames without saving transcripts.
Direct WebRTC connections can expose IP addresses. Partners can record chats.

The browser keeps up to 500 messages in memory and stores sound preferences
and up to 250 blocked session IDs locally. A reload can create a new identity.
The relay limits each socket to 60 handled frames per second. Monitor usage
and apply connection limits before a public launch.

## Project layout

- `src/app/` and `src/components/` contain pages and chat controls.
- `src/lib/` contains the chat engine, encrypted relay client and UI state.
- `relay/` contains the Worker and matchmaking queue.
- `tests/` covers matching, encryption, media and connection recovery.
- `out/`, `.next/` and `node_modules/` are generated locally.

## License

MIT
