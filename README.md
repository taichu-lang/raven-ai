# Raven AI Application

## Quick Start

This project uses [bun](https://bun.sh) as its package manager.

1. **Start the agent backend.** The backend lives in a separate repository: [taichu-lang/raven-agents](https://github.com/taichu-lang/raven-agents). Clone it and start it by following its README.

2. **Configure the web app.** Create `web/.env.development` and point `SERVER_URL` at the running backend:

   ```env
   SERVER_URL=http://localhost:8001
   ```

   (Adjust the port to whatever the backend is listening on.)

3. **Install dependencies and run the web app:**

   ```sh
   cd web
   bun install
   bun dev
   ```

## Notes

### The server of the desktop app

The desktop app (`app/`) talks to `https://api.ravenfeed.tech` by default. To use another server, create `config.json` in the app data directory and restart the app:

```json
{ "upstream": "http://localhost:8001" }
```

The app data directory is `~/Library/Application Support/io.raven.ai` on macOS, `~/.local/share/io.raven.ai` on Linux and `%APPDATA%\io.raven.ai` on Windows. `bun run app:dev` reads the same file. If the file is invalid the local agent does not start; the reason is in `agent/logs/app.log`, in the same directory.

### No dynamic routes in the Tauri app

The Tauri app (`app/`) uses Next.js with `output: "export"`, because Tauri cannot run a Next.js server. Every page must therefore be pre-rendered at build time, which rules out dynamic route segments whose values are only known at runtime, such as a conversation id (`/[locale]/[slug]`). Using one fails with `generateStaticParams() ... Missing: "slug"`, and client navigation falls back to a full page load that 404s.

Only segments with a finite, build-time-known set of values are allowed (for example `[locale]`, via `generateStaticParams`). Pass runtime values through the query string instead, and read them with `useSearchParams` inside a `<Suspense>` boundary. For example, a conversation is opened at `/chat?id=<id>`.

The `web/` app runs a real Next.js server and may keep dynamic routes (`/<id>`). Shared code in `base-ui` must not hard-code paths; get them from the platform context instead (for example `useRavenPlatform().conversationRouter(id)`).
