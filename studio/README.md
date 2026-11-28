# Site Studio

A local tool for adding publications, talks, and teaching entries to this site
without hand-writing YAML, and for committing them without leaving the window.

## Running it

Double-click **`studio/Site Studio.app`**. It starts a small local server and
opens the tool in your browser. Launching it again while it is already running
just reopens the window.

To keep it in the Dock: open it once, then right-click its Dock icon →
Options → Keep in Dock. You can also drag it to your Applications folder — it
finds this repo by its own location, so a shortcut (alias) works, but a *copy*
placed elsewhere would not.

From a terminal instead: `npm run studio`.

## Setting it up on a second Mac

```sh
git pull
```

That is the whole install. The tool has no dependencies beyond Node.js, which
this project already requires.

## What it does

1. **Pick a page** — Publications, Talks & Presentations, or Teaching.
2. **Pick a type** — for publications, one of the six types the schema allows.
   The form changes to match, so you only ever see fields that type accepts.
3. **Fill in the details.** Required fields are marked; the Save button stays
   disabled until they are filled. The preview pane shows the exact `.md` file
   that will be written, including its filename.
4. **Save & check** writes the file, then runs the real Astro build. If the
   entry does not validate, the error appears and nothing is committed.
5. **Commit** stages the files you tick and commits them locally.
6. **Push** sends them to GitHub, which rebuilds the live site in about a
   minute. Nothing is public until you click this.

## Working across two Macs

The tool checks GitHub when it opens and tells you if this Mac is behind the
other one. Two buttons handle it:

- **Check for updates** asks GitHub whether anything new has been pushed. It
  only looks; it never changes your files.
- **Pull** brings those changes down. It rebases, so entries added on both Macs
  end up in one straight line rather than creating a merge commit, and it
  stashes a half-written entry first so you do not lose work in progress.

**Pull before you start adding things.** If this Mac is behind, the panel says
so and the Push button is disabled until you pull — pushing would be rejected
by GitHub anyway. If you push and it is rejected because the other Mac got
there first, the error tells you to pull and push again.

Pull can fail if the *same file* was edited on both Macs. That is rare here,
since each entry is its own file, but if it happens the error appears in the
panel and you can sort it out in Positron.

## Notes

- **Blank optional fields are omitted**, never written as `""`. This matters:
  an empty string satisfies the schema and would suppress the defaults Zod
  applies to absent fields, so `medium: ""` would render as `[]` instead of
  `[Computer software]`.
- **Filenames follow each collection's convention** — a slug from the title for
  publications, `YYYY-MM-DD-slug` for talks, `NN-slug` for teaching. If a file
  of that name already exists, the preview warns you before you overwrite it.
- **Talk dates** are entered with a date picker and stored in the display form
  the site expects (`"February 13, 2025"`), with the ISO date used in the
  filename.
- **Teaching order** is suggested as the next unused number; change it if you
  want the course to appear elsewhere in the list.

## Keeping it in sync with the schema

`studio/schema.mjs` mirrors `src/content.config.ts`. If you add a field or a
publication type there, add it here too. A drift is not silent: the build step
in "Save & check" runs the real schema, so a missing required field shows up as
a validation error rather than a bad commit.

## Files

| File | Purpose |
| --- | --- |
| `Site Studio.app` | Double-clickable launcher |
| `server.mjs` | Local server: writes files, runs git, runs the build |
| `schema.mjs` | Field definitions and the `.md` writer |
| `index.html` | The form UI |
| `.logs/` | Launcher output, gitignored |

## Security

The server binds to `127.0.0.1`, so nothing on your network can reach it. That
alone is not enough, though: while the tool is running, any website open in
your browser could otherwise POST to it and commit or push on your behalf. So
every API request must also

- arrive with the correct `Host` (blocks DNS-rebinding tricks),
- carry no foreign `Origin`,
- be `application/json` (an HTML form cannot send that), and
- present a one-time token that is generated per run and handed only to the
  page the server itself serves.

A fresh token is minted each time the tool starts, so nothing durable leaks if
one is ever exposed.
