# Strangerly

Strangerly exports a static Next.js frontend. The optional WebSocket service
matches random text chats without PeerJS or WebRTC. Video and private rooms use
PeerJS and WebRTC. No accounts or server-side transcripts.

## Deploy the text queue

For one deployment containing both frontend and service, use Node 24 with
a Cloudflare account and run from the repository root:

```sh
npm ci
npm test
NEXT_PUBLIC_MATCH_URL=/match npm run build
npx wrangler@4 deploy
```

For a local check, replace the deploy command with `npx wrangler@4 dev` and
open the printed localhost URL in two browser profiles. Use localhost rather
than a LAN IP for browser crypto. A plain static file server cannot run /match.

To keep the existing Vercel frontend, deploy the Worker first. Set Vercel’s
`NEXT_PUBLIC_MATCH_URL` to the exact Worker URL with the wss scheme and
`/match` path, then rebuild. The Worker accepts its own origin and the
exact production origin in `wrangler.jsonc`. Use separate Workers for staging.
A Vercel Drop of static files alone cannot host this queue. With the variable
unset the original PeerJS mode is retained. Do not mix clients using different
queues when testing.

One Durable Object coordinates the text queue. It pairs waiting sockets in
arrival order, forwards encrypted frames only within each pair and closes both
sockets on departure. Open sockets carry temporary routing state through
hibernation. The browser uses fresh P-256 ECDH keys and AES-GCM per pairing.
There is no authentication of the peer or protection against an actively
malicious key exchange service. Monitor Worker usage and apply deployment-level
connection limits before a public launch. Origin checks do not authenticate clients.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run lint
npm run dev
```

Visit [localhost:3000](http://localhost:3000). For a production preview,
run `npm run build` and then `npm start`. The preview uses Python 3 to
serve the exported `out/` directory on localhost. Use HTTPS on other devices.

## Deploy to Vercel

Import the repository root as a Next.js project with Node.js 24.
The checked-in Vercel configuration installs from the lockfile, runs the
connection tests, and builds the static export. Leave the output directory
on automatic. The app needs no GitHub or Vercel access tokens at runtime.

Set `NEXT_PUBLIC_SITE_URL` to an absolute HTTPS URL to override the production
domain used for link previews. Invite links always use the current origin.

### WebRTC relay for restricted networks

PeerJS handles discovery. If ICE reports only `host` and `srflx` candidates and
the peers cannot reach each other, they have no working TURN relay. PeerJS
[discontinued its free TURN service](https://github.com/orgs/peers/discussions/1172).

To provide a relay, set `NEXT_PUBLIC_ICE_SERVERS_URL` before building to a public
HTTPS endpoint that returns a JSON array of WebRTC ICE servers or an object
with an `iceServers` array. Allow cross-origin GET from the site if necessary.
Use a rate-limited service that issues short-lived credentials. The URL is
visible in the browser. Never put provider secrets in it or in the repository.
For example, the service can return this shape with temporary values.

```json
{
  "iceServers": [
    { "urls": "stun:relay.example:3478" },
    {
      "urls": ["turn:relay.example:3478?transport=udp", "turns:relay.example:443?transport=tcp"],
      "username": "temporary-user",
      "credential": "temporary-password"
    }
  ]
}
```

Each search requests new credentials for the text and video peers. If the
endpoint is absent or unavailable, the app keeps PeerJS defaults. Rebuild
and redeploy after changing the endpoint. A Vercel Drop upload serves the
compiled files and cannot read project environment variables at runtime.

### Publish from Terminal

Run `python3 scripts/publish.py --check` to inspect the local release without
network access. Run `python3 scripts/publish.py` to push the local main branch
to ShouryaWired/strangerly and publish production. Enter a GitHub token at
the Git password prompt and a Vercel token at the second prompt. Avoid putting
credentials in commands or source files. Use `--team SLUG` to select a different
Vercel team.

The helper checks for a linked project named `strangerlychat` or `strangerly`.
It watches an existing production build of the pushed commit when available.
Otherwise it uploads the committed app files to Vercel, reusing or creating
`strangerlychat` if there is no matching Git integration. It checks the home
and chat routes once the build is ready. Creating a project this way does
not install a GitHub integration.

## How matching works

- In PeerJS mode, text and video searches have separate queues for each site host.
  The production domain, team alias and shared Vercel deployment in
  `queueScope` use one queue. Share the stable production URL for new releases.
  Unlisted previews remain isolated. An offline random search resumes when the
  browser comes back online unless the user has cancelled it. One browser holds a waiting
  ID on the PeerJS server. If another browser finds it occupied, it connects
  as a guest with a unique ID. The pair exchange session identifiers and
  acknowledge each other before showing the conversation. After pairing, both
  release their broker IDs so another pair can match.
- A room host gets a code after registration succeeds. An invite such as
  `/chat/#room=ABCD2345` fills the join form. The guest confirms before
  connecting. Only one guest is accepted. Treat the link as confidential.
- If a private room or a random text match stalls between tabs in the same browser, the two tabs
  can exchange text using a BroadcastChannel scoped to their PeerJS offer.
  The room code alone cannot select this channel. Both tabs still have to
  confirm the session. Local matches are labelled "Other tab". Video and
  connections between devices require WebRTC.
- Video uses separate temporary PeerJS endpoints. A text chat can become a
  video call only if each person opts in. Declining, leaving, or timing out
  releases camera and microphone tracks.
- The browser retains up to 500 messages in memory, plus sound preferences
  and a limited session block list in local storage. A block cannot identify a
  person after they reload. The other participant can record a conversation
  and direct connections may expose IP addresses.

## Verify a deployment

1. Open two independent browser sessions. Create a private room in one,
   open the invite in the other, and confirm it. Send messages both ways.
2. Decline a video invite and verify text still works. Accept a new invitation
   using test devices and make sure Stop video ends both streams.
3. Leave and check that the other session shows a closed chat. Try the
   expired invite and verify it stays in the room flow.
4. Test random matching with two sessions on an isolated preview. Use the
   same mode in both. No simulated partners are shown when the queue is empty.
5. Repeat the private-room check on separate devices to verify WebRTC.
   A notice about text connecting between tabs identifies a local fallback.
   A timeout warning in the browser console shows the connection phase and
   ICE candidate types without printing IP addresses, room codes or messages.

The test suite uses an in-memory broker, simulated sockets with real Web Crypto and fake media tracks. PeerJS matches
also depend on access to the public PeerJS broker and WebRTC connectivity
between the two networks. There is no private signalling or TURN service
provided by this repository.

## License

MIT
