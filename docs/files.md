# A guide to the files

The Atlas is plain HTML, CSS and JavaScript. The browser loads the files as they are. There is no build step and no server code.

The comments were taken out of the scripts in this copy. The code itself was not changed.

## Top folder

| File or folder | What it is |
| --- | --- |
| `README.md` | The main page of this repo. |
| `docs/` | These help pages and their pictures. |
| `app/` | The whole Atlas. |
| `index.html`, `landing.css`, `favicon.svg`, `assets/` | A short page about the project. It is not part of the app. |
| `LICENSE` | The MIT licence for the code. |
| `CREDITS.md` | The sources and the credit each one asks for. |

## Inside `app/`

| File or folder | What it is |
| --- | --- |
| `index.html` | The page. It loads the scripts in order. |
| `atlas.css` | All the styles. |
| `data/` | The numbers, in 45 files. Most files hold one data table. A few hold several. |
| `assets/` | Map shapes, terrain pictures, fonts and the map credits. |
| The `.js` files beside `index.html` | The code. 43 files. The groups are below. |

### The page and the map

| File | What it does |
| --- | --- |
| `atlas.js` | Runs the page. It draws the panel, handles clicks and the search box, and keeps the address bar in step with what you picked. |
| `globe.js` | Draws the map. |
| `map-layers.js` | Shades the map for the chosen measure. The map and its key use the same color steps. |
| `map-defaults.js` | Picks the map shown for a question whose answer is national. |
| `map-context.js` | Loads roads, rivers, towns and city areas as you zoom in. |
| `map-relief.js` | Draws the terrain shading. |

### What each number is

| File | What it does |
| --- | --- |
| `measure-records.js` | Holds the facts each number carries: the place, the people, the period, the source and the kind. The words on the screen are written from these facts. |
| `panel-model.js` | Builds the answer panel and the boxes under the map as plain data. `atlas.js` then draws them. |
| `reader-frames.js` | Writes the short notes around a number, such as its period and its unit. |
| `investigations.js` and `household-investigations.js` | List the data tables and say how each one is read. |
| `question-plan.js` | Reads a typed question and finds the table that can answer it. It also says when no table can. |

### The questions

| File | What it does |
| --- | --- |
| `rent-page.js`, `rent-change-story.js`, `rent-history-view.js`, `rent-group-view.js`, `renter-groups-rules.js`, `acs-method.js` | The rent question. This includes the rule that hides a group with too few surveyed households, and the margins for county rent numbers. |
| `basic-needs.js`, `basic-costs.js`, `childcare.js` | The basic budget. `basic-needs.js` adds up one county's budget part by part. |
| `topic-accounts.js`, `topic-accounts-home.js`, `topic-accounts-income.js`, `topic-accounts-prices.js` | The written answer for each question. |
| `group-views.js`, `group-views-home.js`, `group-views-income.js`, `group-views-prices.js` | What the map and panel show when you click a box under the map. |
| `folded-topics.js` | Places national-only tables under the question they support. |
| `stories.js` | The news items, and the set-up of many of the questions. |
| `indicator-strip.js` | The boxes under the map. |
| The other `.js` files | Smaller parts for single topics, such as gas prices, meal costs, food spending by income and housing costs over time. |

### `app/data/`

Each file holds one data table and sets one value on the page, such as `window.ATLAS_PLACE_INCOME`. Most files carry the source name, the source link and the period beside the numbers. The files are made ahead of time. The app does not fetch data from the agencies while you use it.

### `app/assets/`

| File or folder | What it is |
| --- | --- |
| `atlas-geometry.js` | State and county outlines for the wide view, world outlines, lakes, rivers and some terrain pictures. It also holds the map libraries d3 and topojson-client. |
| `county-detail/` | Detailed county outlines, loaded by state as you zoom in. |
| `map-context/` | Roads, rivers, towns and city areas, in tiles. |
| `detail-relief/` | Terrain shading pictures, in tiles. |
| `contiguous-relief.js` | Terrain shading for the wide view. |
| `fonts/` | The Barlow fonts and their licence. |
| `map-sources.txt` | Credits and licence texts for the map data and libraries. |
| `file-list.js` | A list of the map files. |
