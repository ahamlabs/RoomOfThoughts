# Install

There are two ways. Both open the same room at `http://127.0.0.1:5173`. You need only one.

## The one file

`RoomOfThoughts.cmd` works on Windows 10 and 11, Mac, and Linux. You need nothing else. It comes from the repository's Releases page, which is private, so ask the owner if you cannot see it.

**Windows**

1. Double-click the file.
2. If a blue box appears, choose **More info**, then **Run anyway**.

**Mac and Linux**

1. Open Terminal.
2. Type `sh` and a space.
3. Drag the file into the window and press Enter.

The first start downloads Node.js (about 50 MB) and adds a Room of Thoughts icon: on the Desktop on Windows and Mac, in the applications menu on Linux. Use the icon from then on.

You then see a menu. **1** opens the room, **2** puts it online, **0** closes. Leave that window open while you write.

## From the repository

1. Install [Node.js](https://nodejs.org/en/download) 22.19 or newer.
2. Clone the repository and open its folder in a terminal.
3. Run `npm start`.

To stop, close the terminal window.

## Where things are kept

| What | Where |
| --- | --- |
| The room, with the one file | `RoomOfThoughts` in your home folder |
| Your music | `music`, inside the room's folder |
| Your books | `books`, inside the room's folder |
| **Pages you write** | **Only in the browser you wrote them in** |

With the one file, the room's folder is `RoomOfThoughts/room`.

**Clearing the browser's site data deletes your pages.** Save copies with Ctrl S.

## Update and remove

- **Update:** run the newer file, or `git pull` in the repository. Your music, books, pictures and house code stay.
- **Remove:** save your pages, then delete the `RoomOfThoughts` folder and the icon.
