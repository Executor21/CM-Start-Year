# CM Start Year 1.3.0

Start year and CM0102Patcher options for Championship Manager 01/02 (`cm0102.exe` 3.9.68). Windows, portable exe.

## Start year
- **Only the start year** (default): only `cm0102.exe` changes (the same exe changes as CM0102Patcher's year change, with its Euro / World Cup fixes). No date is moved and the Data folder is not changed. If CM0102Patcher's date-shift code is in the exe, it is taken out.
- **As CM0102Patcher does it**: dates of birth, contracts, histories and `player_setup.cfg` move with the year.
  From 2002 on the exe gets CM0102Patcher's date-shift code (Data not changed). Before 2001, or with an original SI database (CM0102Patcher's own test: `staff.dat` byte 0x24 = 0xFE), the Data files are changed.
  Difference from CM0102Patcher 2.33: its Data method turns every date after 31 January into 1 January (`FromCMDate` reads only days 1-31). This tool keeps day and month (29 February becomes 28 February in a year that is not a leap year).
- **Delete later history** (start year before 2001): rows of `club_comp_history`, `nation_comp_history`, `staff_comp_history`, `staff_history` with a year after the start year are deleted, ids renumbered, counts in `index.dat` updated. Example: start 1990 keeps the winners up to 1990 and deletes 1991 on. Going back to 2001 later does not bring them back: they are in the Data backup.
- `Data\CM Start Year.json` records which start year the Data dates are for, so a later change moves them by the right number of years.

- **Move only the Data dates** by X years (minus = back): the exe stays as it is. Dates of birth, referees (officials.dat), contracts, club and staff histories and player_setup.cfg move by X; the nation competition history (World Cup, Euro, ...) by whole 4-year cycles counted from 2001, so every edition stays in a year of its cycle. Moving back by the same number gives the same files.
- How dates move (1.2.0): only the year changes. The data holds day numbers of a common year with leap flag 0, and the screens pick the month by that flag, so day and flag stay (CM0102Patcher recalculates both, and its Data method turns every date after 31 January into 1 January).
- CM0102Patcher's date-shift code moves the nation history by (year - 2001) + 1 (its "test dx,1; je" jumps nowhere). The tool writes "and dx,0xfffc" there: whole 4-year steps. An exe with CM0102Patcher's code gets the fixed one at the next Apply in that mode.
- 1.2.1: the screen also counts the large nations (over 500 people) whose under-21 side has fewer than 16 players young enough. The game gives those sides no stand-in players; a short side shows "virtual_staff..cpp 195" and "match_eng..cpp 612" and then crashes (0x85d8b8). With the start year moved and the dates not, this happens from about 2005 on.
- The screen shows the ages on the first day (players under 14 or over 50, non-players over 75): the game's new-game set-up expects players 14 to 50 and non-players up to 75.

## CM0102Patcher options
Game speed, currency inflation, screen resolution (with the background/menu pictures, and optionally the Pictures folder resized), the on/off options and NO-CD, taken from CM0102Patcher 2.33. Only what you change is written. NO-CD cannot be taken out again (only by restoring the backup). Options CM0102Patcher disables for a Tapani exe, or that need the original exe, are disabled the same way.

## Extra patches
- **Assistant Pick IX Button**: adds an "Assistant" button to pick the best team / the most match-fit / under-21 players, clear and undo-clear the squad. Needs the expanded exe (done automatically). Its messages are in Turkish. It also writes `insert_log.txt` in the game folder: a line for every error box of the game and a crash report if its own code fails. It has no network code. 4 bytes of the author's exe that belong to an older patch of theirs are left out.
- **Find Player Search - School**: PA180U19 or PA180U21 (they change the same bytes: one at a time).
- **Load All Competitions**.
- **Ages the game keeps at a new game** (1.3.0). When a new game starts, a player outside 14-50 or a non-player outside 29-75 gets a new date of birth (in the same year, so the age stays wrong). Allow Very Young Players (player minimum 1, file 0x13684D, CM0102Patcher Misc Patches "AllowVeryYoungPlayers"), Allow Very Old Players (player maximum 99, file 0x136852, this tool), Allow Young And Old Staff (non-players 20-90, file 0x137C72/0x137C76, Misc Patches "AllowYoungAndOld"). The ages panel counts with the ticked limits. They do not stop the "virtual_staff..cpp 195" crash: a club still needs 15 players.

## Backups
- The first change copies the exe to `cm0102.exe.before-start-year.bak` ("Restore exe backup" puts it back).
- Data files are copied to `Data\CM Start Year backup\<date-time>\` before every change.

## Build
```
npm install
npm test            # CM0102_EXE=<untouched cm0102.exe 3.9.68> for the exe tests
npm run dist        # x64 portable exe
npm run dist:x32    # 32-bit portable exe
```
