# pi-sidechat

> [!IMPORTANT]
> This project is a fork of [pi-btw](https://github.com/dbachelder/pi-btw),
> created by [Dan Bachelder (@dbachelder)](https://github.com/dbachelder). Huge
> credit and thanks to Dan for designing, building, and thoughtfully maintaining
> the original extension. `pi-sidechat` stands directly on the foundation of his
> work.

> [![CI](https://github.com/yaadata/pi-sidechat/actions/workflows/ci.yml/badge.svg)](https://github.com/yaadata/pi-sidechat/actions/workflows/ci.yml)
> [![npm version](https://img.shields.io/npm/v/%40yaadata%2Fpi-sidechat.svg)](https://www.npmjs.com/package/@yaadata/pi-sidechat)
> [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A small [pi](https://github.com/earendil-works/pi-mono) extension that adds a
`/side` side conversation channel.

`/side` opens a real pi sub-session with coding-tool access, and it runs
immediately even while the main agent is still busy.

## What it does

- opens a parallel side conversation without interrupting the main run
- runs that side conversation as a real pi sub-session with `read` / `bash` /
  `edit` / `write` tool access
- keeps a continuous PI Sidechat thread by default
- supports `/side:tangent` for a contextless side thread that does not inherit
  the current main-session conversation
- supports `/side:ask` for a read-only side thread that inherits main-session
  context but exposes only `read` / `grep` / `find` / `ls`
- opens a focused PI Sidechat modal shell with its own composer and transcript
- keeps the PI Sidechat overlay open while you switch focus back to the main editor
  with `Alt+/` (remappable)
- keeps PI Sidechat thread entries out of the main agent's future context
- supports Side-only model and thinking overrides without changing the main
  thread settings
- lets you inject the full thread, or a summary of it, back into the main agent
- optionally saves an individual PI Sidechat exchange as a visible session note with
  `--save`

## Install

pi-sidechat supports Pi 0.85.1 through 1.x.

Development dependencies target Pi 1.5.0. CI runs the tests and typecheck
against the locked dependencies, Pi 0.85.1, and the latest published Pi release
on each PR and weekly. Pi 1.5.0 requires Node.js 22.19.0 or newer.

### From npm

```bash
pi install npm:@yaadata/pi-sidechat
```

### From git

```bash
pi install git:github.com/yaadata/pi-sidechat
```

Then reload pi:

```text
/reload
```

### From a local checkout

```bash
pi install /absolute/path/to/pi-sidechat
```

## Usage

```text
/side what file defines this route?
/side how would you refactor this parser?
/side --save summarize the last error in one sentence
/side:new let's start a fresh thread about auth
/side:tangent brainstorm from first principles without using the current chat context
/side:ask what does this module do?
/side:ask --save explain the latest test failure
/side:model openai gpt-5-mini openai-responses
/side:thinking low
/side:inject implement the plan we just discussed
/side:summarize turn that side thread into a short handoff
/side:copy
/side:copy --all
/side:compact keep the decisions and open questions
/side:quit
```

## Commands

### `/side [--save] [question]`

- with no arguments, toggles the PI Sidechat overlay open/closed (requires the TUI;
  pass the question inline on RPC/SDK hosts)
- with a question, runs right away even while pi is busy
- creates or reuses a real PI Sidechat sub-session instead of a one-off completion call
- continues the current PI Sidechat thread
- opens or refreshes the focused PI Sidechat modal shell
- streams into the PI Sidechat modal transcript/status surface
- on RPC/SDK hosts, displays completed inline-question responses as visible
  session notes instead
- persists the PI Sidechat exchange as hidden thread state
- with `--save`, also saves that single exchange as a visible session note

### `/side:new [question]`

- clears the current PI Sidechat thread
- starts a fresh thread that still inherits the current main-session context
- optionally asks the first question in the new thread immediately
- if no question is provided, opens a fresh PI Sidechat modal ready for the next prompt

### `/side:tangent [--save] <question>`

- starts or continues a contextless tangent thread
- does not inherit the current main-session conversation
- if you switch from `/side` to `/side:tangent` (or back), the previous side
  thread is cleared so the modes do not mix
- opens or refreshes the same focused PI Sidechat modal shell
- with `--save`, also saves that single exchange as a visible session note

### `/side:ask [--save] <question>`

- starts or continues an enforced read-only side thread
- inherits the current main-session conversation, exactly like `/side`
- exposes only pi's built-in read-only tools (`read`, `grep`, `find`, `ls`);
  `bash`, `edit`, and `write` are never available to it
- follows up read-only for the lifetime of the thread
- identifies the thread as read-only in the overlay title
- if you switch between `/side`, `/side:tangent`, and `/side:ask`, the previous
  side thread is cleared and the child session is recreated so the capability
  boundary stays unambiguous
- opens or refreshes the same focused PI Sidechat modal shell
- with `--save`, also saves that single exchange as a visible session note

### `/side:quit`

- dismisses the PI Sidechat modal/widget
- clears the current PI Sidechat thread

### `/side:copy [--all]`

- copies the last PI Sidechat answer to the system clipboard
- with `--all`, copies the whole hidden thread as `User:`/`Assistant:` blocks
  separated by `---`
- waits for an in-flight turn first, so it copies the answer you just saw
- never clears or disposes the thread; clipboard failures are reported without
  losing it

### `/side:compact [instructions]`

- compacts the PI Sidechat sub-session context with the current effective PI Sidechat model,
  keeping the hidden thread
- optional `instructions` are passed to the summarizer, like pi's own `/compact`
- waits for the current PI Sidechat turn to finish before compacting
- after compaction the hidden thread becomes the handoff source, because the
  child's rewritten message list no longer lines up with the seeded offset;
  `/side:inject` and `/side:summarize` still send every exchange
- pi keeps roughly the last 20k tokens when compacting, so a short PI Sidechat thread
  reports that it is too small to compact, and re-running right after a
  compaction reports that the thread is already compacted; both leave the thread
  untouched
- a failed compaction is reported and leaves the thread untouched

### `/side:inject [instructions]`

- sends the full PI Sidechat thread back to the main agent as a user message
- if pi is busy, queues it as a follow-up
- clears the PI Sidechat thread after sending

### `/side:summarize [instructions]`

- summarizes the PI Sidechat thread with the current effective PI Sidechat model
- always runs summarize with thinking off, even if PI Sidechat is using a thinking
  override
- injects the summary into the main agent
- if pi is busy, queues it as a follow-up
- clears the PI Sidechat thread after sending

### `/side:model [<provider> <model> <api> | clear]`

- with no args, shows the current effective PI Sidechat model and whether it is
  inherited or overridden
- with values, sets a Side-only model override
- `clear` removes the override and returns PI Sidechat to inheriting the main thread
  model
- if the configured PI Sidechat model has no credentials, PI Sidechat warns and falls back to
  the main thread model

### `/side:thinking [<level> | clear]`

- with no args, shows the current effective PI Sidechat thinking level and whether it
  is inherited or overridden
- with a value, sets a Side-only thinking override for normal PI Sidechat turns
- `clear` removes the override and returns PI Sidechat to inheriting the main thread
  thinking level
- changing `/side:model` or `/side:thinking` disposes the current Side
  sub-session and applies the new settings on the next PI Sidechat prompt while
  preserving the hidden thread

## Overlay controls

- the focused composer keeps the terminal cursor at the PI Sidechat input for IME
  candidate positioning, including during background main-session redraws
- mouse-wheel input over PI Sidechat scrolls its transcript without scrolling the main
  session, including at the top/bottom boundaries; recent Pi fullscreen versions
  route wheel input outside PI Sidechat to the main session (on Pi 0.85.x, switch focus
  to the main editor first)
- `Up` / `Down` and `PageUp` / `PageDown` scroll the focused PI Sidechat transcript
  (Up/Down navigate suggestions while slash completion is open)
- thinking blocks and tool results fold. The fold state lives in the overlay
  only: it is never written to settings, and `/side:new`, `/side:quit`, a mode
  switch, or a restored thread resets it
  - thinking blocks: a folded block is one `Thinking ...` row. Blocks follow the
    main thread's `hideThinkingBlock` (visible unless the main session hides
    thinking) on Pi 0.99.0 or newer, and stay visible on older Pi, which cannot
    read that setting. In Pi fullscreen mode a click anywhere inside a block
    folds just that block; `ctrl+t` (follows a remapped `app.thinking.toggle`)
    toggles every block
  - tool results: each result sits directly under the call that produced it,
    even when parallel calls finish out of order. In Pi fullscreen mode a click
    inside a block folds that tool once its result has arrived; `ctrl+o`
    (follows a remapped `app.tools.expand`) toggles every tool. A folded result
    shows a 5-row preview ending in `... (ctrl+o to expand)`, the only sign of a
    fold since the badge row carries no arrow. An expanded result shows the
    whole output, capped like the main session at 2000 lines or 50KB, whichever
    hits first. A plain result carries no header row; a failure is labeled
    `↳ error` in the failure's color, a capped result `↳ truncated`
    (`↳ error · truncated` when both apply), and a tool still working keeps
    `↳ running…` above the output it has streamed so far
- `Alt+w` switches the overlay between its framed window layout (inset from the
  terminal edges) and a full-width layout; `Alt+h` switches the dialog between
  the window height and the full height. `Alt+h` re-lays out in place, so your
  draft, cursor, transcript position, and slash completion survive the switch
- full-width mode makes terminal Shift+drag selection capture only the dialog's
  own text, which is handy for copying without pulling in surrounding
  main-screen content
- window mode keeps the full box frame; full-width mode drops the side borders
  and corner glyphs (keeping only horizontal rules) so those border columns
  never land inside a drag selection
- `Alt+/` (global) opens the PI Sidechat overlay when closed, or hides/shows it when
  open (returning focus to the main editor when hidden); `Super+/` and
  `Ctrl+Alt+w` work as fallbacks
- `Alt+w` (width), `Alt+h` (height), and `Ctrl+C` on an empty draft (quit, same
  as `/side:quit`) are modal-scoped and only active inside the PI Sidechat overlay
- configure default overlay layout (`overlay`), shortcut overrides
  (`shortcuts`), built-in tools (`tools`), extensions, and workspace in
  `~/.pi/agent/sidechat.json` (see [Configuration](#configuration));
  `PI_SIDE_TOGGLE_KEYS`, `PI_SIDE_WIDTH_KEYS`, `PI_SIDE_HEIGHT_KEYS`, and
  `PI_SIDE_QUIT_KEYS` env vars take precedence over `sidechat.json`, which takes
  precedence over built-in defaults
- identifiers combine `ctrl`, `shift`, `alt`, and `super` with one base key
  (letter, digit, symbol, or named key like `enter`/`f5`); the base key needs
  `ctrl`, `alt`, or `super` unless it is an F-key, and `escape` cannot be bound
  (pi-tui refuses modifiers on it). Unset uses the next fallback; any explicit
  value is taken literally, so bad entries warn and are skipped, and an empty
  list disables that toggle
- a key bound by more than one list stays with toggle first, then width, then
  height, then quit; the later list drops it with a warning
- the hint line shows each toggle's first key with its toggle name
  (`↑↓ scroll · Alt+/ toggle · Alt+w width · Alt+h height · Ctrl+c quit`)
- `Esc` does not dismiss the overlay (it only closes an open slash-completion
  dropdown). To close without clearing, run `/side` with no arguments; to quit
  and clear the thread, run `/side:quit` or press `Ctrl+C` on an empty draft
  inside the modal (while streaming, the first close/quit aborts the request and
  keeps the partial transcript visible; repeat to close or quit)
- PI Sidechat opens top-centered so the main session remains visible underneath it

## Behavior

### Real sub-session model

PI Sidechat is implemented as an actual pi sub-session with its own in-memory session
state, transcript events, and tool surface.

- contextual `/side` threads seed that sub-session from the current main-session
  branch while filtering out Side-visible notes from the parent context
- `/side:tangent` starts the same PI Sidechat UI in a contextless mode with no
  inherited main-session conversation
- `/side:ask` seeds the same main-session context as `/side` but restricts the
  child session's tool surface to pi's read-only tools, so the boundary is
  structural rather than prompt-based
- PI Sidechat can inherit the main thread model/thinking settings or use Side-only
  overrides via `/side:model` and `/side:thinking`
- `/side:summarize` uses the current effective PI Sidechat model but keeps thinking off
- the overlay transcript/status line is driven from sub-session events, so tool
  activity, streaming deltas, failures, and recovery are all visible without
  scraping rendered output
- child prompts preserve the main session's instructions and append an
  authoritative list of their own tools; inherited tool/skill instructions and
  historical tool calls do not grant additional capabilities
- handoff commands (`/side:inject` and `/side:summarize`) read from the Side
  sub-session thread rather than maintaining a separate manual transcript model,
  except after `/side:compact`, where the child's rewritten messages no longer
  map onto the hidden thread and handoff falls back to the recorded exchanges

### In-modal slash behavior

Type `/` at the start of the composer to see Side-owned commands. Keep typing to
filter, use Up/Down to select, and Tab or Enter to complete a partial command.
Completion inserts the command and a trailing space without submitting. Enter on
an exact command or with arguments submits normally. Escape closes the list
without dismissing the overlay. The menu shares space with the transcript rather
than growing the modal.

Inside the PI Sidechat modal composer, slash handling is split at the Side/session
boundary:

- `/side`, `/side:new`, `/side:tangent`, `/side:ask`, `/side:quit`,
  `/side:copy`, `/side:compact`, `/side:model`, `/side:thinking`,
  `/side:inject`, and `/side:summarize` stay owned by PI Sidechat because they control
  PI Sidechat lifecycle, configuration, or handoff behavior
- any other slash-prefixed input is routed through the PI Sidechat sub-session's normal
  `prompt()` path
- this means ordinary pi slash commands like `/help` are handled by the
  sub-session instead of being rejected by a modal-only fallback
- if the sub-session cannot handle a slash command, PI Sidechat surfaces the real
  sub-session failure through the transcript/status state instead of inventing
  an "unsupported slash input" warning

This keeps Side-owned lifecycle commands explicit while giving the side
conversation the same slash-command surface as the underlying sub-session.

### Hidden PI Sidechat thread state

PI Sidechat exchanges are persisted in the session as hidden custom entries so they:

- survive reloads and restarts
- rehydrate the PI Sidechat modal shell for the current branch
- preserve whether the current side thread is a normal `/side` thread, a
  contextless `/side:tangent`, or a read-only `/side:ask` thread
- preserve the current Side-only model and thinking overrides for that session
  history
- stay out of the main agent's LLM context

### Visible saved notes

If you use `--save`, that one PI Sidechat exchange is also written as a visible custom
message in the session transcript.

## Configuration

All options live in `~/.pi/agent/sidechat.json` (or `sidechat.json` in
`PI_CODING_AGENT_DIR`). A trusted project's `.pi/sidechat.json` can override
per-project options (except `shortcuts`, which load once from the global file at
startup). Untrusted projects are ignored.

```json
{
  "overlay": "full",
  "shortcuts": {
    "toggle": "ctrl+/",
    "width": "alt+w",
    "height": "alt+h",
    "quit": "ctrl+c"
  },
  "tools": ["read", "grep", "find", "ls"],
  "extensions": ["npm:pi-web-access"],
  "providerExtensions": ["npm:pi-cursor-sdk"],
  "workspace": "local"
}
```

| Option               | Type                                        | Default                             | Trusted project override   | Notes                                                                                                                                                                                                                                 |
| -------------------- | ------------------------------------------- | ----------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overlay`            | `"window" \| "full" \| { width?, height? }` | `"window"`                          | Per-axis override          | Applied on `session_start`; runtime `width`/`height` toggles still work.                                                                                                                                                              |
| `shortcuts`          | `{ toggle?, width?, height?, quit? }`       | Built-in defaults                   | Global only                | Each value is a comma-separated string or string array (`""` or `[]` disables). Precedence: `PI_SIDE_*_KEYS` env vars > `sidechat.json` > built-in defaults.                                                                          |
| `tools`              | Array of built-in tool names                | `["read", "bash", "edit", "write"]` | Replaces list (incl. `[]`) | Allowed: `"read"`, `"bash"`, `"edit"`, `"write"`, `"grep"`, `"find"`, `"ls"`, `"powershell"` (`"powershell"` is rejected with `workspace: "ssh"`). Applies to `/side` and `/side:tangent` (local & SSH). `/side:ask` and `/side:summarize` ignore `tools`. |
| `extensions`         | Array of Pi package/path strings            | `[]`                                | Replaces list (incl. `[]`) | Opt-in tools (e.g. `web_search` via `npm:pi-web-access`) for `/side` and `/side:tangent`. Ignored by `/side:ask` and `/side:summarize`.                                                                                               |
| `providerExtensions` | Array of Pi package/path strings            | `[]`                                | Replaces list (incl. `[]`) | Model-provider extensions loaded in every child session (incl. `/side:ask` and `/side:summarize`); tools they register are discarded.                                                                                                 |
| `workspace`          | `"local" \| "ssh"`                          | `"local"`                           | Replaces value             | Selects local tools or the active parent SSH workspace (independent of `extensions` and `tools`).                                                                                                                                     |

Config for `tools`, `extensions`, `providerExtensions`, and `workspace` is read
when a child session is created; run `/side:quit` to apply changes to an
existing thread.

### Built-in tools (`tools`)

By default `/side` and `/side:tangent` expose Pi's standard coding toolset
(`["read", "bash", "edit", "write"]`). Set `"tools"` to narrow or customize
it—for example, `["read", "grep", "find", "ls"]` limits built-in tools to
read-only while still letting opt-in `extensions` such as `npm:pi-web-access`
run. Set `"tools": []` to expose no built-in tools.

Duplicates are removed and unknown names fail validation. `/side:ask` always
keeps its structural read-only set (`["read", "grep", "find", "ls"]`) and
ignores `"tools"`.

### Opt-in extension tools (`extensions`)

PI Sidechat loads no extensions by default. To enable tools such as `web_search` and
`fetch_content` in `/side` and `/side:tangent`, list them under `extensions`.

Sources can be Pi `npm:` or `git:` packages, or local extension files/package
directories. Local paths are relative to the config file's directory (`~/` is
expanded). Remote packages are resolved into a separate PI Sidechat cache under the
agent directory's `side/` folder and can be installed on first use. Pin a source
version when you need reproducible behavior.

Only listed sources are loaded. PI Sidechat runs their lifecycle handlers headlessly
(`ctx.hasUI === false`) and exposes their tools alongside the configured
built-in tools (or `read`, `bash`, `edit`, and `write` by default), including
tools registered at startup. The capability note follows the child's active
tools. Load/startup errors stop child creation and are reported with the failing
source; clear, mode/model changes, and parent shutdown run extension cleanup
before disposal.

Choose extensions that support headless sessions. Tools requiring interactive
dialogs (such as `ask_user`) need additional UI integration. PI Sidechat does not
import extension skills, prompt templates, themes, widgets, or shortcuts into
its UI. Extensions are trusted code, not sandboxed: separate package installs
avoid sharing the parent's cached extension factory, but extensions may still
use shared files or external services. A local source already registered by the
parent (including via symlink) is rejected; use an `npm:` or `git:` source for a
separate install.

`/side:ask` ignores the `extensions` setting and never loads extension tools. It
still loads `providerExtensions` and workspace selection while retaining its
read-only Pi tool set. `/side:summarize` remains tool-free. Extension configuration is machine/project
configuration, not persisted in hidden conversation-history entries.

### Provider extensions (`providerExtensions`)

Some providers serve only sessions where their own extension is loaded and
bound. [pi-cursor-sdk](https://github.com/fitchmultz/pi-cursor-sdk) is one:
without it, a Cursor model that works in the main session fails in PI Sidechat with
`no native session request receipt`. List those packages under
`providerExtensions`.

PI Sidechat installs and loads each provider extension in every child session,
including `/side:ask` and `/side:summarize`, so the child gets its own provider
registration. Provider extensions contribute their model provider and lifecycle
only: tools they register are discarded, so every mode keeps its usual Pi tool
set. The list follows the same rules as `extensions`: a trusted project's list
replaces the global one, sources use the same formats, and a local source the
parent already loaded is rejected. Run `/side:quit` to apply changes to an
existing thread.

Pi's tool list does not limit what a provider runs itself. Cursor runs its own
native tools even when Pi offers none, so `/side:ask` and `/side:summarize` are
read-only and tool-free only for Pi tools. See pi-cursor-sdk's
`PI_CURSOR_NATIVE_TOOLS` setting to restrict Cursor.

### SSH workspaces (`workspace`)

Default is `"local"`, even when the parent is over SSH. The overlay and
capability note label the active workspace.

Set `"workspace": "ssh"` to target the active parent SSH workspace. Requires
`@99percentpeople/pi-ssh-remote` 0.6.2+ in the parent (do not add it to
`extensions`). PI Sidechat opens a separate connection using its public
transport/adapter APIs without running its extension lifecycle. Auth uses SSH
keys, your SSH agent, and the parent's SSH config (no password copying or
dialogs).

- `/side` and `/side:tangent`: remote `read`, `bash`, `edit`, `write` (or your
  configured `tools`; `"powershell"` throws a config error).
- `/side:ask`: remote `read`, `grep`, `find`, `ls` only; no extensions.
- Errors surface directly with no local fallback. Instructions and session files
  stay local; shells use the remote environment.

New SSH threads require an active parent SSH workspace. Existing threads block
after disconnects or workspace changes, and saved threads cannot resume on a
different workspace—run `/side:quit` after changing host/directory, `/ssh-exit`,
or `workspace` config.

## Why

Sometimes you want to:

- ask a clarifying question while the main agent keeps working
- think through next steps without derailing the current turn
- explore an idea, then inject it back once it's ready

## Included skill

This package also ships a small `side` skill so pi can better recognize when a
side-conversation workflow is appropriate.

It helps with discoverability and guidance, but it is not required for the
extension itself to work.

## Development

The extension entrypoint is:

- `extensions/side.ts`

The included skill is:

- `skills/side/SKILL.md`

To use it without installing:

```bash
pi -e /path/to/pi-sidechat
```

## License

MIT
