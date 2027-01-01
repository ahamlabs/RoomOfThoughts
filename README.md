# Room of Thoughts

*A writer's room in your browser: a typewriter, a fire, cats, and friends who visit by key.*

![The room](docs/images/room.jpg)

**Documentation: https://psypherion.github.io/room-of-thoughts-docs/**

## Run it

1. Install [Node.js](https://nodejs.org/en/download) 22.19 or newer.
2. In this folder, run `npm start`.
3. The room opens at http://127.0.0.1:5173. Close the terminal window to stop.

**Without Node.js:** download `RoomOfThoughts.cmd` from this repository's Releases. On Windows, double-click it. On Mac or Linux, type `sh` and a space in Terminal, drag the file in, and press Enter.

## Let friends visit

1. Make a free [Cloudflare](https://dash.cloudflare.com/sign-up) account and confirm your email address.
2. Run `npm run setup` and press Allow in the browser.
3. Open the link it prints in every browser you write in. **Never share that link.**
4. For each friend, cut a key in **Drawer, Keys** and send them the key's link.

Run `npm run setup` again to send changes. [Full steps](https://psypherion.github.io/room-of-thoughts-docs/online.html).

## Remember

- Pages are saved only in the browser you wrote them in. **Ctrl S** saves a copy.
- The room on your computer and the one online are separate.
- `.house.json` holds your private link. Git ignores it; never commit it.

## Keep this repository private

`people/` holds Renderpeople models, whose licence does not allow offering them as files others can take. Deleting the folder later is not enough, because it stays in the Git history. The Releases contain them too. Check your rights to the pictures in `art/` as well.

Working on the code: [docs/DEVELOPING.md](docs/DEVELOPING.md).

## Credits

Three.js 0.172.0 (MIT), PDF.js 4.10.38 (Apache 2.0) and the typefaces (their licences are beside them) are in `vendor/`.

Chess is played by Stockfish.js 19.0.2, by the Stockfish developers, Nathan Rugg and Chess.com, LLC, under the GNU GPL version 3. It runs as a separate program. Its licence, authors and source are in `engine/`; keep those files with it if you pass the project on.

The people are free samples from Renderpeople (renderpeople.com), under Renderpeople's own licence. It allows use in real-time projects, but the models must not be offered so that others can easily take them out as files. That is why `people/` holds sealed files rather than plain 3D models. Sealing discourages copying; it cannot prevent it. Do not add the original downloads to this folder or to a public repository, and ask info@renderpeople.com before opening the site to the public. The coats, skirts, hats, scarves and glasses were made for this room.

The bodies of the cats (calico, tuxedo, bengal) are CC0 models by Mint (mint.gg). The skeletons, skin weights, fur lengths and other coats were made for this room.
