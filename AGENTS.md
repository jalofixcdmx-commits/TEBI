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

## App architecture
- Keep the public home usable before sign-in; authenticated personal data uses the generated Cloud client and owner-only RLS because sessions are browser-held.
- Separate speech practice rules from UI and test them; only detected user voice consumes the daily allowance.
- Keep per-user daily recovery snapshots locally and synchronize with Cloud, merging by maximum elapsed voice time to avoid giving back used time.
- Use manifest-only installation without app-shell caching; connection loss pauses practice and queues snapshots rather than promising offline speech recognition.

- Render the official character in a shared proportion-preserving CSS animation wrapper; practice uses a viewport-bound stage with separate header and action rows so character motion cannot cover controls.

- Decide login requests with the shared session-recovery predicate and show the initial access dialog only after auth recovery; keep theme preference locally available before profile reads.
- Reuse the manifest-only install prompt control for home-screen installation; never add an app-shell worker just to expose installation.

- Keep volume in one browser-safe external store and reuse the shared control on every screen so navigation never resets the user choice.
- Guard microphone callbacks and pending permissions with a session generation; silence recovery waits for the spoken prompt to finish so stale events cannot strand the microphone or count TEBI audio.
