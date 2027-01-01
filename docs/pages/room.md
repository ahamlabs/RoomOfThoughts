# The room

## Walking

![The door wall](images/door.jpg)

Press **Stand up**. W A S D or the arrow keys walk, the mouse looks round, Shift hurries. Point the dot at something and click, or press E, to use it. Esc frees the mouse. **Sit down** takes you back to the desk. Every chair works the same way: you walk round to it, draw it out by the back, step in and sit. Any walking key gets you up.

Worth clicking: the window, the armchair, the fire, the shelf, the radio and record player, the clock, the mirror, the chess board, the cats, their food jar and bowl, and the door.

## The phone

![A picture with the front camera](images/phone.jpg)

Press **Phone** in the corner, or P while standing.

- **Messages:** one conversation for each friend whose key you hold, or who holds yours. Text, voice up to two minutes, and pictures. "Seen" means they have opened it. This needs the online room.
- **Camera:** drag the picture to aim. **Front** turns it on yourself, **1×** goes closer or wider, and the round button takes the picture. At the tall mirror, **Take a picture** is the first button.
- **Pictures** keeps what you take, in this browser. Open one to save it as a file, send it or delete it.

It uses the room's own cameras, never the ones in your computer. Only voice messages use your microphone, and only while you record.

## Breaks

**Break** offers coffee or tea, a cigarette, the window, a laser dot for the cats, waving and dancing, chess, something to read, music, and Shut your eyes, which dims the lamp until the alarm or any key wakes you. Click the clock to set a 25 minute alarm and keep working. The cigarette goes if you take the ashtray off the desk, in Drawer, Room.

## Music

- **The radio** composes its own music and needs nothing.
- **Records** are your own files: mp3, m4a, wav, flac or ogg. Put them in the `music` folder, or bring them in at the record player.
- **With a friend in the room** you both hear the same thing at the same moment, your own records included. The file is sent to them when you play it, so a large one starts a little later for them the first time. Spotify plays only for you: its rules do not allow passing it on.
- **Volumes** for the machine, the room and the music are in Drawer, Sound, with six backgrounds such as Rainy night and Quiet library.

### Spotify (optional, not yet tried with a live account)

Uses the official Web Playback SDK, and only from `http://127.0.0.1:5173`.

1. You need Spotify Premium. Create an app at developer.spotify.com and tick Web Playback SDK and Web API.
2. Add `http://127.0.0.1:5173/` as a redirect URI, exactly like that. Spotify does not accept `localhost`.
3. Click the radio, paste the client ID, and connect. Then paste a playlist link and press Play.

In development mode Spotify allows up to five listeners, each added by hand on the app's user list. Its rules also forbid syncing visuals to its audio, so nothing in the room moves with Spotify.

## Cats

Two by default. Drawer, Room, Cats sets none to six, and "Cats may sit on the desk" keeps them off it. They nap by the fire and in the armchair, watch the street, wash, chase each other, rub round your ankles when you stand, and sometimes sit on your paper or press a key. A cat's paw never prints: your text cannot be changed by one. A cat on the paper stack leaves when you need a sheet.

- Stroke: click a cat.
- Feed: on your feet, click the jar on the cabinet by the right-hand wall, or the bowl.
- Laser: L while standing, or Break, Laser dot. Look around to move it; L or a click puts it away.
- Litter box: far left corner, by the door wall. Click it to clean it.

Name them in Drawer, Keys. Each one's mood drifts through the day between moody and very affectionate, and changes how it treats you.

## Chess

![Chess with a cat](images/board.jpg)

Click the chess board, or Break, Play chess. You sit down and see the board flat, from straight above. Drag a piece, or click it and then a square; dots show where it may go. **From the chair** shows the carved pieces from where you sit instead. The card keeps the moves, what has been taken, and who is ahead. The first time, whichever cat is in the best mood takes the chair across from you; choose another in the card. It needs no server.

- It thinks, then pushes the piece with a paw. What it captures goes over the edge of the table.
- Thirteen strengths by Elo: 200, 400, 600, 800, 1000, 1200, 1600, 1800, 2000, 2200, 2800, 3000 and 3200. Mood moves a cat up to 50 points either way, except at 3200. From 1600 these are Stockfish's own rating settings; below that they were set by playing levels against each other. They are approximate, and not the same scale as a chess site or FIDE.
- Take back undoes your last move and the cat's answer. Give up, or start again as White or Black, whenever you like. The game is kept if you leave.
- The cat has opinions. It remarks on captures, checks, good moves, blunders and slow thinking, and each of the six has its own voice. **May talk** in the card turns this off. The lines are in `src/banter.js`; add your own there.
- Click the cat to stroke it. If you take very long over a move it may wash, or fall asleep; it wakes when you play.
- A cat out delivering a letter finishes that first.

The moves come from Stockfish 19, in `engine/`. If it cannot load, a small brain in `src/catchess.js` plays instead, much more weakly.

To play a friend, choose them **Across the board**. You can be in the same room, or each at home over several days. The server checks every move.

## You

Drawer, You, or click the tall mirror on the left wall, past the bookcase. Choose one of six people, then an outfit, or put your own together: long coat, full skirt, fedora, beret, scarf, glasses, with a colour and cloth for each part. The hands you see in front of you are that person's too; Drawer, Room can give them another skin tone. Others see you walk, sit, type, read, play chess, wave (G) and dance (T).

## Light, furniture and pictures

**Drawer, Room** starts with four whole rooms: The old writer, The scholar, The retro room and Solitude. Below them you can change the light (or let it follow the clock), rain, thunder, fire, the view, desk, walls, curtains, lamp, what stands on the desk, and the number of cats.

### Pictures

Pictures live in `art/` and are named by number. The number is the frame.

| File | Frame | Now |
| --- | --- | --- |
| `1` | Over the fireplace | The bearded novelist |
| `2` | Left wall, near the window | Under the tree at sunset |
| `3` | Left wall, behind the armchair | The man in the hat, with coffee |
| `4` | Window wall, right of the bookcases | The bronze rider |
| `5` | Right wall, past the bookcases | The inventor |
| `6` | Right wall, past the lamp and the cats' cabinet | Black hole |
| `7` | Door wall, left of the door | Mass bending space |
| `8` | Door wall, right of the door | The equation |
| `9` | Door wall, far right | Table of particles |
| `10` | Window wall, left of the fireplace | empty |
| `11` | Left wall, past the mirror (narrow) | empty |
| `12` | Right wall, far corner | empty |

Left and right are as you face that wall; the left and right walls are as you face the window.

To change one, save your picture as that number with its own extension (`4.png`, `10.jpg`) in `art/`, remove the old file with that number, and reload. jpg, jpeg, png, webp, avif and gif work, up to 12 pictures. A number with no file has no frame, so a folder holding only `4.png` gives a room with one picture. Any shape fits: the frame is cut to the picture.

Every picture is faded as it is hung: weaker colour, softer blacks, cream whites, no shine. Your file is not changed. The amounts are in `fade()` in `src/frames.js`; places and largest sizes are in `src/pictures.js`.

## The door

Stand up, walk to the door and click it: you take the knob, turn it and push. Behind it is a closed curved space (a 3-sphere, drawn exactly in `src/dream.js`) with books adrift. The white light stands opposite the door, so every direction leads to it. Reach it and you wake in the chair. Esc wakes you early; the door behind you leads back.

If you have a friend's key in your pocket, the light leads to their door instead.
