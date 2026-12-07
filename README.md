# A2UI in Storybook: a proof of concept

[A2UI](https://a2ui.org) lets an AI agent describe a user interface as data.
The app draws that interface with its own components, and the agent can only pick from a catalog of components the app offers.

This prototype answers two questions.
Can Storybook generate that catalog from what it already knows about the components?
Can Storybook be the place where a person or an agent composes an interface from the catalog and sees it rendered with the real components?

Both work, with the gaps listed under [What we learned](#what-we-learned).

![The composer: a dashboard built by an agent on the canvas, the A2UI panel on the right](docs/composer.jpg)

> **Status:** a throwaway prototype, not production code.
> It runs on `storybook@11.0.0-beta.1` with `@a2ui/react` and `@a2ui/web_core` 0.15.0, which implement version 1.0 of the A2UI protocol.

## What you need

| Requirement | Notes |
| --- | --- |
| Node.js 22.18 or newer | Tested on 22.22 and 24.19. The scripts run `.ts` files with plain `node`. |
| npm | The one that ships with Node.js. |
| Claude Code CLI, optional | Only the prompt box needs it. `claude` must be on the `PATH` and signed in. Everything else works without it. |

## Start it

The repository is private, so you need access to it.

```sh
git clone https://github.com/storybookjs/poc-a2ui-integration.git
cd poc-a2ui-integration
npm install
npm run storybook
```

Storybook does not open a browser tab on its own.
Open <http://localhost:6016/?path=/story/a2ui-composer--surface>.

The canvas says "The surface is empty" and the **A2UI** panel sits on the right.
That panel is the composer.

## Try it

The steps build on each other and take about ten minutes.

### 1. Compose a surface by hand

1. In the A2UI panel, under **Add a component**, click **Stack**, then **Heading**, then **Button**.
2. The canvas now shows a real heading and a real button from `src/components`.
3. Click a row in the **Surface** list to edit its props underneath.

A new component starts with the props of its first story.
It goes into the container named next to **Add a component**, for example "into Stack (root)".
The arrows move a component among its siblings, and the bin removes it.

### 2. Let an agent build it

This step needs the Claude Code CLI.

1. Click **Clear canvas**.
2. Paste this into the prompt box.

   ```text
   A sales dashboard: a page heading with a short subtitle, four KPIs in a row, a weekly orders chart next to a storage usage card, a top customers table, and a primary button to create a report.
   ```

3. Click **Generate surface**, or press Cmd+Enter (Ctrl+Enter on Windows and Linux).

After a few seconds the dashboard appears and the panel reports the run.

```text
Generated in 8.9 s, accepted on attempt 1.
```

The prompt box now changes the surface that is on screen.
Try a follow-up and click **Update surface**.

```text
Make the weekly orders chart taller and add a badge that says Live next to the page heading.
```

Results differ from run to run, because a model writes them.
The server checks every reply with the official A2UI validator before it reaches the canvas.
A rejected reply goes back to the model together with the validator's error, up to three attempts.

### 3. Find out what an element is

Hold Alt (Option on a Mac) and move the pointer over the canvas.
A card names the component under the pointer, where it sits and which stories it has.
Click while holding Alt to open the first story of that component.

![Holding Alt over the chart shows that it is a BarChart inside Stack, Grid and Card](docs/locator.jpg)

### 4. Read the catalog

Open the **Catalog** tab.
It shows what the agent is offered and where every prop came from.
Expand a component to see its props.
The `catalog.json` link opens the document an agent would read.

![The Catalog tab with the mapping counts and the props of BarChart](docs/catalog-tab.jpg)

### 5. Read the payload

Open the **Payload** tab.
It shows the A2UI messages that describe the surface on screen, and whether the renderer accepted them under its strict validation rules.
The composer has no editor format of its own.
What you edit is the A2UI payload.

### 6. Push a surface from outside

Any agent can send a surface to the dev server over HTTP.
Run this in a second terminal while the composer is open.

```sh
curl -X POST -H 'Content-Type: application/json' \
  --data @scripts/sample-surface.json \
  http://localhost:6016/a2ui/surface
```

```json
{
  "ok": true
}
```

The canvas switches to the sample dashboard, and the **Events** tab logs "Surface pushed by an external agent".
Click **Archive old reports** on the canvas.
The **Events** tab logs the event that button would send to an agent, under "Action sent to the agent".

The server rejects a surface the catalog does not allow, and says why.
This request asks for a `Badge` with a tone that does not exist.

```sh
curl -X POST -H 'Content-Type: application/json' \
  --data '[{"version":"1.0","createSurface":{"surfaceId":"composer","catalogId":"http://localhost:6016/a2ui/catalog.json","components":[{"id":"root","component":"Badge","children":"New","tone":"purple"}]}}]' \
  http://localhost:6016/a2ui/surface
```

```json
{
  "error": "Validation failed for component 'Badge' (root): tone: Invalid enum value. Expected info | success | warning | danger | neutral, received 'purple'"
}
```

### 7. Try it on a real library

The same addon runs on ten Material UI components.

```sh
npm run storybook:mui
```

Open <http://localhost:6017/?path=/story/a2ui-composer--surface>.
Both Storybooks can run at the same time.

```text
A billing status card: a heading, a short description, a warning alert that the card expires soon, a row with a Paid chip and an avatar, a progress bar at 72 percent, a text field for the billing email, and a contained primary button to update the payment method.
```

![A billing card built by an agent from Material UI components](docs/material-ui.jpg)

## How it works

```text
1. Build the catalog, on the dev server

   component source ── docgen ──────▶ props, enums, descriptions ──┐
   component source ── TypeScript ──▶ array and object shapes ─────┼──▶ catalog.json
   stories ─────────── args ────────▶ text or children, examples ──┘    bundle.json

   catalog.json   what an agent reads: names, props, descriptions
   bundle.json    the catalog plus the story file of every component

2. Render a surface

   agent ── A2UI messages ──▶ validator ──▶ @a2ui/react renderer ──▶ canvas
                                                     ▲
   bundle.json ── imports each story file ───────────┘
                  and binds its component to the catalog name
```

The validator is the official A2UI message processor.
It runs on the server for everything an agent sends, and again in the browser before rendering.

The agent never sees component code.
It reads the catalog and answers with data such as `{ "id": "status", "component": "Badge", "children": "Paid", "tone": "success" }`.
The renderer owns the mapping from a name to a component.
The catalog id and the component name are the only link between the two sides.

This is the source of one component.

```tsx
export interface BadgeProps {
  /** The badge label. Keep it to one or two words. */
  children: ReactNode;
  /** Semantic color of the badge. */
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}

/** A small status label. */
export const Badge = ({ children, tone = 'neutral' }: BadgeProps) => (
  <span className={`acme-badge acme-badge--${tone}`}>{children}</span>
);
```

This is its entry in the generated catalog.
The comments became the descriptions the agent reads, and `children` became a text prop because the stories pass text.

```json
"Badge": {
  "type": "object",
  "description": "A small status label.",
  "properties": {
    "component": { "const": "Badge" },
    "children": {
      "$ref": "common_types.json#/$defs/DynamicString",
      "description": "The badge label. Keep it to one or two words."
    },
    "tone": {
      "type": "string",
      "enum": ["info", "success", "warning", "danger", "neutral"],
      "description": "Semantic color of the badge.",
      "default": "neutral"
    }
  },
  "required": ["component", "children"]
}
```

The prompt box sends the prompt to the dev server over Storybook's own channel.
The server starts the local `claude` CLI with the catalog as the system prompt and all tools switched off.
It uses your Claude Code login, so the prototype holds no API key.
The model is `sonnet` unless `A2UI_AGENT_MODEL` names another one.

## What we learned

The numbers were measured on 2026-12-07 with the versions named at the top.

| | Demo design system | Material UI, ten components |
| --- | --- | --- |
| Components offered | 13 of 13 | 10 of 10 |
| Props offered | 41 of 41 | 94 of 373 |
| From docgen as they are | 29 | 63 |
| Resolved with TypeScript | 3 | 10 |
| Text or children, decided by the stories | 8 | 7 |
| Text by default, because no story passes the prop | 0 | 11 |
| Actions | 1 | 3 |
| Catalog size, minified | 9,024 bytes | 31,709 bytes |

- **Docgen covers most props, but not all.**
  Scalars and enums map straight from Storybook's docgen.
  An array or object prop arrives as a type name only, for example `BarChartDatum[]`.
  The prototype resolves those with a second TypeScript program, which a real build should not need.
- **Stories fill a gap that types cannot.**
  `ReactNode` has no A2UI equivalent.
  The prototype looks at what the stories pass.
  Text makes the prop a text prop, and components make it a list of children.
  Stories also supply the example values a new component starts with.
  When no story passes the prop, the prototype offers it as text.
  That happens to 11 Material UI props such as `startIcon`, `icon` and `avatar`, which expect an element and not text.
- **A real library needs curation.**
  For Material UI the generator drops 279 of 373 props.
  232 are optional, undocumented and unused by every story, which covers `className`, `style` and the spacing shorthands such as `mt` and `px`.
  The other 47 have a type with no JSON Schema form, such as `sx`, `classes`, `slots` and `slotProps`.
  Both rules are defaults of this prototype and not an agreed design.
  The descriptions need the same care.
  Seven of the ten Material UI components describe themselves with a list of links to their docs, and that list is what the agent reads.
- **Enum order is not reliable.**
  Docgen lists the values of a union in TypeScript's internal order and not in source order.
  `Badge` declares `neutral` first, and the catalog lists `info` first.
  For Material UI the order also differs between the first request after a start and the later ones, so that catalog is not stable byte for byte.
- **The official tooling accepts the result.**
  The A2UI loader and strict validator accept the generated catalogs, and the A2UI React renderer draws the surfaces with the real components.
- **A model needs nothing but the catalog.**
  In the eight runs recorded for this page, every surface was accepted on the first attempt, in 6.5 to 8.9 seconds.

## What it does not do

- It has no agent protocol transport.
  A2UI normally travels over A2A or AG-UI, and here it is one channel event and one HTTP route.
- It holds no conversation.
  Every prompt is a fresh model call that gets the current surface as context.
- It does not stream.
  The agent returns one complete `createSurface` message.
- It sends nothing back to the agent.
  A click on a button that has an action produces an A2UI event, and the **Events** tab only logs it.
- It needs the dev server.
  A static Storybook build has no server side, so neither the catalog routes nor the agent exist there.
  The composer story of a static build shows an error in place of the canvas.
- It supports React with Vite only.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| `Error: listen EADDRINUSE: address already in use 127.0.0.1:6016` | Port 6016 is taken. Run `npm run storybook -- -p 7007`. The catalog id contains the port, so the sample surface then needs it too: `sed 's/localhost:6016/localhost:7007/' scripts/sample-surface.json \| curl -X POST -H 'Content-Type: application/json' --data @- http://localhost:7007/a2ui/surface`. |
| `Catalog not found: http://localhost:6016/a2ui/catalog.json` | The surface names a catalog on another port. See the row above. |
| ``Could not start the `claude` CLI: spawn claude ENOENT`` under the prompt box | The Claude Code CLI is not on the `PATH`. Install it and sign in, or skip step 2. |
| `npm install` prints an `ERESOLVE overriding peer dependency` warning for `@a2ui/markdown-it` (npm 10), or `allow-scripts` warnings for `esbuild` and `fsevents` (npm 11) | Ignore them. The install succeeds and Storybook starts. |
| An old surface is on the canvas | The composer keeps the surface in the browser's local storage. Click **Clear canvas**. |
| The A2UI panel is at the bottom or hidden | Press Alt+D to move it, or Alt+A to show it. Storybook remembers the layout per browser. |

## Reference

### What is where

| Path | What it does |
| --- | --- |
| `addon/catalog/` | Turns the docgen of every component into an A2UI catalog, and cuts it into one catalog per component. |
| `addon/server/` | Validates messages with the official A2UI message processor and runs the agent loop. |
| `addon/preset.ts` | Adds the routes and the agent to the Storybook dev server. |
| `addon/preview/` | The composer story. It renders A2UI messages with the real components through `@a2ui/react`, and holds the Alt-hover locator. |
| `addon/manager.tsx`, `addon/manager/` | The composer panel with the prompt box, the palette, the layer list, the props inspector and the tabs. |
| `addon/surface/state.ts` | The editing operations. |
| `src/components/` | A small demo design system with one story file per component. |
| `realworld/`, `.storybook-mui/` | Ten Material UI components with their own Storybook config. |
| `catalogs/` | The generated catalogs as files. |

### Routes the addon adds to the dev server

| Route | What it does |
| --- | --- |
| `GET /a2ui/catalog.json` | Returns the A2UI catalog an agent reads. |
| `GET /a2ui/bundle.json` | Returns the catalog plus how every prop of every component was mapped. The composer reads this. |
| `POST /a2ui/surface` | Takes A2UI messages, validates them, and shows them in every open composer. Answers 422 with the validator's error when it rejects them. |

### Catalog files

`catalogs/acme` and `catalogs/mui` hold the catalogs as files, the form an A2UI agent SDK loads.
`catalog.json` is the whole design system in one catalog, and equals what `GET /a2ui/catalog.json` serves.
For Material UI the two can differ in the order of the values inside an enum, as described under [What we learned](#what-we-learned).
Each `<Component>.catalog.json` is a complete catalog with that one component.
A surface combines them by putting the `catalogId` of its catalog on every component.
The ids of the per-component catalogs are names only, and no route serves them.

These files are the agent's half.
A renderer outside Storybook also needs a module that maps every component name to its component.
The prototype builds that mapping in the browser from the story files and does not write it to disk.

### Scripts

Run these from the project root.

| Command | What it does |
| --- | --- |
| `npm run storybook` | Starts the demo design system on port 6016. |
| `npm run storybook:mui` | Starts the Material UI components on port 6017. |
| `npm run typecheck` | Type-checks the addon, the components and the scripts. |
| `node scripts/generate-catalog.ts` | Generates the catalog from the saved docgen in `scripts/docgen-sample.json`, without a running Storybook. Loads it with the official loader and runs six validation cases. |
| `node scripts/coverage.mjs scripts/acme-bundle.json` | Tabulates how each prop was mapped, from a saved `/a2ui/bundle.json`. `scripts/mui-bundle.json` holds the Material UI one. |
| `node scripts/write-catalogs.ts http://localhost:6016/a2ui/bundle.json catalogs/acme` | Writes `catalog.json` and one `<Component>.catalog.json` per component, and checks each with the official loader and validator. Takes a saved bundle file in place of the URL. |
