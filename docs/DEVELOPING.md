# Developing

No build step and no dependencies to install. `npm start` serves the folder, `npm test` runs the tests.

| Command | Does |
| --- | --- |
| `npm start` | Opens the room at http://127.0.0.1:5173 |
| `npm test` | Runs the tests |
| `npm run online` | Tries the online version on this machine |
| `npm run setup` | Puts it on your Cloudflare account, or updates it |
| `npm run onefile` | Makes `dist/RoomOfThoughts.cmd` |
| `npm run docs` | Makes the documentation site in `dist/docs` from `docs/pages` |

## How it fits together

The page is stored as a list of **strikes**: which letter, where, how hard, with how worn a ribbon. The text, the picture of the paper, the carriage position and the exports are all worked out from that list. Correcting a letter adds a strike; nothing is erased from the record.

| File | What it does |
| --- | --- |
| `src/engine.js` | Pages, strikes, margins, bell, corrections, ribbon wear. No DOM or 3D. |
| `src/modes.js` | Letter, manuscript, poem, journal and script set-up |
| `src/ink.js` | Draws paper stock and uneven ink on a canvas |
| `src/sheet.js` | Bendable paper: how it wraps the roller, hangs from a hand, lies on a pile |
| `src/machines.js` | The four typewriters and the mechanism they share |
| `src/room.js` | Desk, lamp, window, weather, fire, candle, clock |
| `src/sound.js` | Every sound, synthesised with Web Audio |
| `src/post.js` | Bloom, grain, lens fringing, vignette, in one pass |
| `src/smooth.js` | Fewer pieces to draw, cheaper lights, still copies of far things, shaders built ahead |
| `src/pace.js` | Even movement and automatic sharpness |
| `src/tiers.js` | Four steps of light, shadow and finish; the first guess from the graphics card; the light pool |
| `src/docs.js` | The document engine: reads PDF, EPUB, text and Markdown, sets pages, writes EPUB. Independent of the room |
| `src/library.js` | The shelf and the open book |
| `src/study.js` | What you do in the room: reading, binding, breaks, music cards |
| `src/rituals.js` | Coffee, cigarette, smoke, and what the hands do |
| `src/hands.js` | Two first-person hands: finger bones, grips, arm reach. Wears the scanned hand of your person, or a plain one if it is missing |
| `src/touch.js` | The solid things hands and arms go round |
| `src/seat.js`, `src/route.js` | Each chair: drawing it out, sitting, getting up; the way round the furniture |
| `src/dream.js` | What is behind the door |
| `src/place.js` | Size of the room and where things stand |
| `src/word.js` | Typed sheets back into Word, text and Markdown |
| `src/cat.js` | One cat: skeleton, legs, tail, fur, poses |
| `src/cats.js` | What the cats do, their things, and feeding, stroking and the laser |
| `src/pictures.js`, `src/frames.js` | The numbered pictures and their fading |
| `src/fire.js` | The fireplace, logs, flames and firelight |
| `src/person.js`, `people/` | The six people: walking, sitting, typing, habits, eyes, hats and clothes; `*-hand.bin` are their hands for your own view |
| `src/house.js` | Keys, doors in the light, visits, letters, the mirror and the wardrobe |
| `src/things.js` | The key, the envelope, the doors |
| `src/table.js`, `src/board.js`, `src/chess.js` | The chess table; the flat board and pieces; the rules of chess |
| `src/live.js` | Conversations, files on request, music in step, the shared lamp, fire and window |
| `src/phone.js` | The phone: messages, voice, camera, pictures |
| `src/banter.js` | What the cats say over the board, and when |
| `src/catchess.js`, `engine/` | How a cat chooses its move; the Stockfish engine it asks |
| `src/net.js` | Talks to the server; encryption |
| `server/worker.js`, `wrangler.toml` | The server, for Cloudflare Workers and Durable Objects |
| `server/setup.mjs` | Puts it online, step by step |
| `server/open.mjs`, `server/unpack.mjs` | The menu and the updater used by the one-file version |
| `server/headers.mjs`, `server/lists.mjs` | What the page is allowed to do; lists made before each deploy |
| `serve.mjs`, `sw.js` | The server on your machine; the offline copy |
| `tools/` | Makes the one-file version |
| `docs/` | The guide |
| `vendor/` | Three.js, PDF.js and the typefaces, with their licences |
| `src/walk.js` | Standing, walking, looking, sitting, using things |
| `src/typescript.js` | Types a whole document onto sheets |
| `src/music.js` | The radio that composes, the record player |
| `src/spotify.js` | Optional Spotify module |
| `src/ui.js` | The drawer and the small card |
| `src/store.js` | Settings and pages in IndexedDB |
| `src/pdf.js`, `src/text.js` | Exports |
| `src/main.js` | Joins it together: input, dragging, camera, page handling |

## Adding a typewriter

Add an entry to `MACHINES` in `src/machines.js`: a side profile for the shell, key shape, keyboard rows, colours, return speed and a `snd` block that tunes its sounds. It appears in the drawer by itself.

