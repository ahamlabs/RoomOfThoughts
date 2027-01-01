# Put it online

**Do you need this?** Only for visits, letters and chess with a friend. Writing alone does not need it. You do it once; friends set up nothing, and your computer does not have to stay on.

## Set it up

1. Make a free account at [cloudflare.com](https://dash.cloudflare.com/sign-up) and confirm your email address.
2. Start the setup, whichever way you installed the room:
   - The one file: open Room of Thoughts and choose **2**.
   - The repository: run `npm run setup`.
3. A browser page opens. Press **Allow**.
4. If it asks to register a workers.dev name, answer **Y** and type one. It becomes part of your address, `https://room-of-thoughts.NAME.workers.dev`, and it is public.
5. Wait for **Done**. A new address can take several minutes to answer.
6. **Your own link** is printed and opened. It ends in `/#house=` and a code. Open it once in every browser you write in.

**Never share your own link.** It makes whoever opens it an owner of the house. Friends get keys instead.

To send changes later, do step 2 again. Your address and link stay the same.

## Let a friend in

1. In the online room, open **Drawer, Keys** and fill in your name.
2. Cut a key: write who it is for. **Open everything to them** is ticked: every finished page, book and record, now and later. Untick it to choose single pages instead.
3. Send them the link privately. Point them to [Visiting](visiting.html).

One key is for one person. Cut another for the next friend.

A key works the moment it is cut, and stops the moment you cancel it. To open everything on a key you cut before, tick **Everything in the room** under it in Drawer, Keys, or press **Open everything to all of them**.

Your books and records are sent when a friend first asks for one, so your room must be open in a browser for that. After that the server keeps a scrambled copy.

## Which link is which

| Link | Who it is for | What it does |
| --- | --- | --- |
| Ends in `#house=` | You only | Makes that browser yours |
| A key link, from Drawer, Keys | One friend | Lets them into your room, and gives them a room of their own |
| The plain address | Nobody needs it | Shows the room, but visits and letters stay locked |

## Good to know

- The room on your computer and the one online are **separate**. To move a page, save it with Ctrl S in one and open it in the other.
- Friends can cut keys to their own rooms. The people they invite also use your server, but cannot enter your room without a key from you.
- Cancelling a key shuts that person out of your room at once. They keep their own room; there is no way yet to remove a writer from the server.
- The free plan allows 100,000 requests a day. Past that, visits and letters stop until midnight UTC. Writing carries on.
- Your own link is kept in `.house.json` in the room's folder. Never share or commit that file.

## Change your link

If your own link leaks: delete `.house.json`, run the setup again, and open the new link in your browsers. The old one stops opening rooms for new browsers.

## What is private

- Pages, notes and letters are encrypted in the browser before they are sent, and the secret is inside the key. The server holds scrambled text only.
- Messages, voice, pictures, books and records are encrypted the same way.
- The server can see which rooms exist, when people visit, who writes to whom and when, how large it is, and chess moves. It cannot see what is said.
- Your own pages are stored unencrypted in your browser, like any site's data. Anyone using your computer account can read them.
- Whoever has a key's link before your friend opens it can use it, so send it privately. You can cancel a key at any time.
- The page may only run its own code and only talk to its own server and Spotify. Everything it needs is in this folder, with nothing loaded from other sites.
- The server refuses oversized messages, requests from other sites, and more than about 300 requests a minute from one address.
- The copy on your machine answers only to your machine, and does not hand out private files.
