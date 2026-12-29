---
name: side
description: Helps you use the /side side-conversation workflow effectively. Use when you want to think in parallel, ask side questions without interrupting ongoing work, or inject a side thread back into the main agent.
---

# Side

Use this skill when the user wants to work in parallel with the main agent instead of derailing the current turn.

## When to use Side

Prefer the Side workflow when the user wants to:

- ask a side question while the main agent keeps working
- brainstorm or compare options without interrupting the current run
- prepare a plan or summary before handing it back to the main agent
- keep exploratory discussion out of the main transcript/context

## Commands

Use these commands in your guidance to the user:

```text
/side [question]
/side --save <question>
/side:new [question]
/side:tangent <question>
/side:tangent --save <question>
/side:ask <question>
/side:ask --save <question>
/side:quit
/side:model [<provider> <model> <api> | clear]
/side:thinking [<level> | clear]
/side:inject [instructions]
/side:summarize [instructions]
/side:copy [--all]
/side:compact [instructions]
```

## How to guide the user

### For a quick side question

Recommend:

```text
/side <question>
```

Use this when the user wants an immediate aside and does not need a visible saved note.

### For a saved one-off note

Recommend:

```text
/side --save <question>
```

Use this when the user wants the exchange to appear as a visible Side note in the session transcript.

### For a fresh side thread

Recommend:

```text
/side:new
```

or

```text
/side:new <question>
```

Use this when the previous Side discussion is no longer relevant, but you still want the new side thread to inherit the current main-session context.

### For a contextless tangent thread

Recommend:

```text
/side:tangent <question>
```

or

```text
/side:tangent --save <question>
```

Use this when the user wants a side conversation that does not include the current main-session context.

### For an enforced read-only side question

Recommend:

```text
/side:ask <question>
```

or

```text
/side:ask --save <question>
```

Use this when the user wants a side question that inherits the current main-session context but must not be able to change anything. The read-only thread only has `read`, `grep`, `find`, and `ls`; it never has `bash`, `edit`, or `write`.

### To hand the full thread back to the main agent

Recommend:

```text
/side:inject <instructions>
```

Use this when the exact discussion matters and the user wants the main agent to act on it.

### To hand back a condensed version

Recommend:

```text
/side:summarize <instructions>
```

Use this when the thread is long and only the distilled outcome should go back into the main agent.

### To copy the last answer or the whole thread

Recommend:

```text
/side:copy
/side:copy --all
```

Use this when the user wants the text on the clipboard instead of in the main agent. `/side:copy` copies the last answer; `--all` copies every exchange. Copying never clears the thread.

### To shrink the Side context

Recommend:

```text
/side:compact <instructions>
```

Use this when the Side thread has grown long but the user wants to keep talking in it. Compaction keeps the hidden thread, so `/side:inject` and `/side:summarize` still send every exchange. Pi keeps roughly the last 20k tokens, so a short thread reports that it is too small to compact.

### To make Side cheaper or faster than the main thread

Recommend:

```text
/side:model <provider> <model> <api>
/side:thinking <level>
```

Use these when the main thread should keep its current model or thinking level, but Side should run with a different cost/speed profile.

## Recommendation rules

- Prefer `/side` over normal chat when the user explicitly wants a side conversation.
- Prefer `/side:tangent` when the user wants that side conversation to be contextless.
- Prefer `/side:ask` when the user wants a side conversation that cannot modify the workspace.
- Prefer `/side:summarize` over `/side:inject` for long exploratory threads.
- Prefer `/side:copy` when the user wants the answer on the clipboard rather than in the main agent.
- Prefer `/side:compact` when the Side thread is long but the user wants to keep working in it.
- Prefer `/side:inject` when precise wording, detailed tradeoffs, or a full plan matters.
- Suggest `/side:new` before starting a totally unrelated side topic when main-session context is still useful.
- Suggest `/side:quit` when the sidechat thread should be closed and cleared.
- Suggest `/side:model` or `/side:thinking` when the user wants Side to be cheaper, faster, or less deliberative than the main thread.

## Response style

When helping the user use Side:

- give the exact slash command to run
- explain briefly why that command fits
- keep the guidance short and operational

## Examples

### Example: brainstorm while coding continues

```text
/side what are the risks of switching this to optimistic updates?
```

### Example: create a clean new thread

```text
/side:new sketch a safer migration plan
```

### Example: start a contextless tangent

```text
/side:tangent think through this from first principles without using the current chat context
```

### Example: ask a read-only side question

```text
/side:ask what does the token refresh path do without changing anything?
```

### Example: send the result back

```text
/side:summarize implement the recommended migration plan
```

### Example: make Side cheaper than the main thread

```text
/side:model openai gpt-5-mini openai-responses
/side:thinking low
```
