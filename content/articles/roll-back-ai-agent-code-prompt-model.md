**To roll back an AI agent safely, release its code, prompt and model as one
set, and restore the whole set. Rolling back only the part that looks guilty
can be worse than the bug. In our rehearsal, five of the eight combinations of
old and new parts were broken. One of them raised no error at all: it
refunded $1.00 instead of about $1,200 in 5 of 20 cases.**

| Code | Prompt | Model | Correct refunds out of 20 | How it failed                 |
| ---- | ------ | ----- | ------------------------- | ----------------------------- |
| v1   | v1     | v1    | 20                        | The old release               |
| v2   | v2     | v2    | 20                        | The new release               |
| v2   | v2     | v1    | 20                        | Works                         |
| v1   | v1     | v2    | 15                        | **5 wrong amounts, no error** |
| v1   | v2     | v1    | 0                         | Error on every call           |
| v1   | v2     | v2    | 0                         | Error on every call           |
| v2   | v1     | v1    | 0                         | Error on every call           |
| v2   | v1     | v2    | 0                         | Error on every call           |

## What we tested

On 22 December 2026 we wrote a small refund agent with two versions of each
part and ran 20 fixed cases through all eight combinations on a laptop. The
"model" was a script, so results are repeatable. Version 1 of the prompt asks
for a line such as `REFUND A-100 1200.00`; version 2 asks for JSON. The new
model writes large amounts with a comma, `$1,200.00`, and the old code reads
that as 1. Your failures will be different. The lesson is that the parts depend
on each other in ways no single diff shows.

## Is it really the release?

Look at what changed at the time the errors started:

| What you see                           | Likely cause                       | First step                              |
| -------------------------------------- | ---------------------------------- | --------------------------------------- |
| Errors from the minute of a deploy     | Code, or code and prompt mismatch  | Restore the last good release           |
| Quality fell, no deploy that day       | A prompt was edited in a dashboard | Restore the prompt's previous version   |
| Quality fell, nothing of yours changed | The model behind an alias moved    | Pin the dated model name                |
| Only one customer is affected          | Their data or tools                | Don't roll back; look at their traces   |
| Every call fails with `429` or `503`   | The provider                       | Use the fallback; a rollback won't help |

## Put all three in one release record

Keep a file in the repository, and log its ID with every model call:

```yaml
# agent-release.yaml
release: 2026-12-22.1
code: 4f1c9e2 # git commit of the deployed image
prompt: support-refund@7 # an immutable version, never "latest"
model: gpt-6.1-terra # use a dated snapshot if the provider has one
parameters: { max_output_tokens: 800 }
tools_schema: sha256:9b1e... # hash of the tool definitions
evaluation: { set: refunds-v12, passed: 197, of: 200 }
previous: 2026-12-15.2
```

The rule that makes this work: production reads only from this file. If someone
can change a prompt in a web page and production uses it at once, you have a
release that isn't recorded anywhere.

### Prompts belong in the release

If a prompt lives in the repository, a code rollback restores it for free. If
it lives in a prompt tool, reference an exact version. "Latest" is the prompt
equivalent of an unpinned dependency.

### Pin the model, and expect it to end

Providers retire models. A pinned version may be gone in a year, so an old
release has a last date on which it can be restored. Note the retirement date
in the record, and test the newer model before it.

## The rollback, in order

1. **Stop new actions.** Turn off the tools that write or pay, and leave reading
   on. Runs that are halfway through may otherwise finish with mixed parts.
2. **Restore all three** from the `previous` record, in one change.
3. **Run the evaluation set** against the restored combination. It passed a
   month ago, but the model or the data may have changed since.
4. **Decide about runs in progress.** A saved conversation may contain tool
   calls in the new format. Let those runs finish on the new release, or start
   them again on the old one. Don't mix.
5. **Turn the tools back on**, and compare actions with expected totals for an
   hour.
6. **Repair what was done.** A rollback changes future calls. The 5 wrong
   refunds are still in your database: find them by the release ID you logged.

The last step usually takes longest, and it's only possible if every action
carries the release ID.

## Which to pick

- **One repository for everything** for most teams. Rollback is one deploy.
- **A prompt registry with version numbers** when people who don't write code
  edit prompts. Promote through the release file.
- **A canary** when you change the model. Send it 5–10% of traffic and compare
  cost, errors and corrections by users before continuing.

## Verify it

Rehearse on staging. Release a prompt that breaks the output format on purpose,
let the evaluation fail, and time the way back to the last good release. Write
down each step that needed a person or a password. Then restore only the code
and watch what happens; you'll see why the set matters.

## On Gregale

On Gregale (we run it), code and prompts in one repository roll back together:

```sh
gregale rollback my-agent
```

If you use managed prompts, a beta feature of the AI gateway, those have their
own history: `gregale ai prompts rollback support-reply` restores the previous
version, and a [model canary](/docs/ai-gateway-model-canaries) rolls back by
itself when errors or cost rise. These are separate commands. Gregale doesn't
restore code, prompt and model in one step, so keep the release record and run
them in the order above. Database changes aren't undone either.

Related: [undo what an AI agent changed](/articles/undo-ai-agent-changes),
[roll back code and database
together](/articles/rollback-code-and-database) and [RAG evaluation as a
release gate](/articles/rag-evaluation-metrics-release-gate).

Sources: our rehearsal; Gregale docs on [managed
prompts](/docs/ai-gateway-managed-prompts) and
[rollback](/docs/rollback-to-revision).

If only the wording changes, you can [change the prompt without a release](/articles/change-ai-prompt-without-redeploying).
