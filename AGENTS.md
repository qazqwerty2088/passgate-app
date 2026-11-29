<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## passgate app rules

- The app is a single client-only state machine in src/routes/index.tsx (ssr: false); screens live in src/components/passgate, client logic in src/lib/passgate. Why: ported from a Vite SPA that relies on browser speech/mic APIs.
- AI questions, feedback and interviewer voice go through server functions in src/lib/interview.functions.ts (Lovable AI Gateway); client falls back to the local engine / browser TTS on failure. Why: the flow must never dead-end.
- ID+password login resolves username -> email on the server (signInWithUsername) and never exposes emails to the browser. Why: privacy.
- The resume text is never stored or kept after questions are generated (interview gets resume=""). Why: user requirement.
