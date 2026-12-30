# Claymaid

Turn your Mermaid architecture into claymotion. Paste a flowchart or an architecture diagram, and it becomes a small clay world where messages travel along the links, one step at a time.

**Try it:** https://suvirbhargav.github.io/claymaid/

It runs in the browser. There is no server, no build step and no AI, and the diagram never leaves the page. A share link holds the whole diagram after the `#`.

**Save video** makes an MP4 of the whole loop, 1920 × 1080 (upright on a phone). It needs a browser with WebCodecs: a recent Chrome, Edge, Safari or desktop Firefox.

## Run it

```bash
npm start              # needs Python 3, then open http://127.0.0.1:4173
npm test               # the unit tests, needs Node 22 or newer
npm install            # once, before the browser tests
npm run test:browser   # opens the page in your installed Chrome and tries it out
```

The page itself needs no install. `npm install` only fetches [Playwright](https://playwright.dev), which the browser tests use to steer Chrome.

Any static host works, GitHub Pages included.

## What it reads

**Flowcharts** (`flowchart`, `graph`): all directions, box shapes, link styles and labels, `&`, chains, subgraphs. Styling and click lines are skipped.

**Architecture diagrams** (`architecture-beta`, `architecture`): groups, services, junctions, icons, arrows and link labels such as `a:R -[save]-> L:b`. The side most links leave from sets the direction. Otherwise the boxes are placed automatically, so `align` is skipped.

Other diagram types are not supported yet. At most 24 boxes on the table at a time; up to 12 reads best. A bigger system fits when parts of it are closed groups, see below.

Links play in the order you write them. Links from one `A --> B & C` play together.

Names and shapes pick the clay model. To choose one yourself, add a comment, which Mermaid ignores:

```
%% clay: api = robot
```

Models: service, person, screen, queue, database, cache, mailbox, clock, bank, cloud, bucket, lock, robot, decision.

One comment can name several boxes: `%% clay: api, worker = robot`.

## Looking inside a box

A subgraph (or a group in an architecture diagram) can be one box that opens. Add a comment with its name:

```
flowchart LR
  web[Web shop] -->|save| api
  subgraph back [Back end]
    api[Orders API] -->|store| db[(Orders)]
  end
  %% clay: back = closed
```

The table then shows Back end as one framed box. A click on it, or the **Look inside** list, shows the boxes inside it, together with the boxes outside that they are linked to. **Back** returns.

- Links into the group are written to the boxes inside it, as above. On the level above they lead to the closed box.
- A group inside a closed group can be closed too, for one more level.
- A closed group gets a model like any box: from its name, or from `%% clay: back = database`.
- Steps, pictures, videos and share links are for the level on the table.
- Other Mermaid tools ignore the comment and show the subgraph with everything in it.

## The real examples

Six examples are simplified drawings of real projects, made from the files in their public repositories: Online Boutique, eShop, Supabase, Immich, Argo CD and claymation. They show the main links only. The claymation one shows how its drawing page works and can be opened in nine places, each read from the source of that part. This project is not affiliated with or endorsed by those projects or their owners.

## How it is built

| File | Job |
|---|---|
| `src/parse.js` | Mermaid text to plain data |
| `src/levels.js` | Cuts one level out of a diagram: the top, or the inside of a closed group |
| `src/layout.js` | Places boxes, leads links around them |
| `src/models.js` | The clay models |
| `src/timeline.js` | When each step plays |
| `src/scene.js` | The table, the camera and the animation |
| `src/film.js` | The MP4 export |
| `src/app.js` | The page |
| `test/` | Unit tests for everything that runs without a browser |
| `browser/` | Tests that open the page in Chrome: drawing, buttons, going inside a box, saved files, share link |

## Licence

MIT, see [LICENSE](LICENSE).

`vendor/` holds copies of [claymation](https://github.com/fournarin/claymation) 1.6.0, [three.js](https://threejs.org) 0.162.0 and [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) 5.2.2, all MIT, with their licences.
