# CM Start Year 3.1

Start year and CM0102Patcher options for Championship Manager 01/02 (`cm0102.exe` 3.9.68). Windows, portable exe.

## Check And Fix (3.0)
Everything that is wrong with the open exe and its database, each with its ways out and one marked Recommended; Do All Recommended writes them as one change (`src/core/solve.js`). Undo Last Change puts back the exe and the Data files of the last change (`src/core/undo.js`, copies in the settings folder of the app).
The year of a database is taken from the exe that comes with it, when that is next to yours. Without it, it is read from the winners of its leagues, and offered only when the ages of the players agree: look if it is right.
English and Greek (`src/renderer/lang_el.js`).

## The real season of a database (3.1)
The updates of the community have births moved back to 2001. People of the original game who are in the update too have all moved by the same number of years, and that number gives the season (`src/core/realyear.js`, the births of the original in `src/data/births2001.bin.gz`). No clear answer: the program says so.
Start years 2005, 2009, 2013, 2017, 2021 and 2025: the exe also gets the 32 real nations of the first World Cup, because the game does not fill the list by itself.

## Start year
- **Only the start year** (default): only `cm0102.exe` changes (the same exe changes as CM0102Patcher's year change, with its Euro / World Cup fixes). No date is moved and the Data folder is not changed. If CM0102Patcher's date-shift code is in the exe, it is taken out.
- **As CM0102Patcher does it**: dates of birth, contracts, histories and `player_setup.cfg` move with the year.
  From 2002 on the exe gets CM0102Patcher's date-shift code (Data not changed). Before 2001, or with an original SI database (CM0102Patcher's own test: `staff.dat` byte 0x24 = 0xFE), the Data files are changed.
  Difference from CM0102Patcher 2.33: its Data method turns every date after 31 January into 1 January (`FromCMDate` reads only days 1-31). This tool keeps day and month (29 February becomes 28 February in a year that is not a leap year).
- **Delete later history** (start year before 2001): rows of `club_comp_history`, `nation_comp_history`, `staff_comp_history`, `staff_history` with a year after the start year are deleted, ids renumbered, counts in `index.dat` updated. Example: start 1990 keeps the winners up to 1990 and deletes 1991 on. Going back to 2001 later does not bring them back: they are in the Data backup.
- **Start years before 2001** (2.8): the fixed date 1 January 1997 in the transfer lists of the computer clubs (file 0x43ce77, 0x439bbc) moves with the year (start year minus 4). CM0102Patcher leaves it, so in a game before 1997 the lists were never cleaned and the game could stop with "transfer_manager..cpp 10691". An exe changed by an earlier version gets it with one Apply of the same year. The same number at file 0x43afee is only for saves of an older version of the game and stays.
- **Start years before 1980** (2.9): the game does not read the fixtures of a season before 1980 (file 0x1ac3e1). It gave no message, but no league match was played until 1980 and the tables stayed at zero. The number is now the start year.
- **World Cup qualifiers before 2001** (2.9): the first campaign of Europe, South America and Asia (file 0x5182dc, 0x52036e, 0x511cb8, in the original game 2004) is now the first one after the start year (1970: 1972). CM0102Patcher moves only some of them, and only for some years; where it does, its number stays.
- An exe changed by an earlier version gets both with one Apply of the same year. Start a new game after it: a saved game is not repaired.
- `Data\CM Start Year.json` records which start year the Data dates are for, so a later change moves them by the right number of years.

- **Move only the Data dates** by X years (minus = back): the exe stays as it is. Dates of birth, referees (officials.dat), contracts, club and staff histories and player_setup.cfg move by X; the nation competition history (World Cup, Euro, ...) by whole 4-year cycles counted from 2001, so every edition stays in a year of its cycle. Moving back by the same number gives the same files.
- How dates move (1.2.0): only the year changes. The data holds day numbers of a common year with leap flag 0, and the screens pick the month by that flag, so day and flag stay (CM0102Patcher recalculates both, and its Data method turns every date after 31 January into 1 January).
- CM0102Patcher's date-shift code moves the nation history by (year - 2001) + 1 (its "test dx,1; je" jumps nowhere). The tool writes "and dx,0xfffc" there: whole 4-year steps. An exe with CM0102Patcher's code gets the fixed one at the next Apply in that mode.
- 1.2.1: the screen also counts the large nations (over 500 people) whose under-21 side has fewer than 16 players young enough. The game gives those sides no stand-in players; a short side shows "virtual_staff..cpp 195" and "match_eng..cpp 612" and then crashes (0x85d8b8). With the start year moved and the dates not, this happens from about 2005 on.
- The screen shows the ages on the first day (players under 14 or over 50, non-players over 75): the game's new-game set-up expects players 14 to 50 and non-players up to 75.

## Database names (1.4.0)
When the game loads, `cm0102.exe` looks in the database for 1,263 names: nations, competitions, awards, clubs, colours and continents (set_key_ids 0x601a40). A database with no row of one of them stops the game with **"index.cpp 5809"** ("Unable to find the ... index"). Databases of another era rename those rows (USSR, West Germany, German Bundesliga, English Alliance Premier League...), and their makers ship their own exe with the names changed.

The "Database names" box says how many names the Data folder next to the exe lacks. **Fix names...** lists them, each with the row of this database suggested to take its place, and writes the chosen rows' names into the exe:
- **The database's own exe** (green): another game exe in the game folder or the Data folder (for example `CM 197071 Fast.exe`) is read, and the name it looks for is used.
- **Same name written another way** (green): only case, accents, spaces or dots differ.
- **Row in the same place**: the rows of the original database and of this one are lined up (rows with the same name fix the line; between them rows pair up in order).
- **Similar row / similar name**: clubs are matched by name among the clubs of the same nation; others by likeness of the name.
- **Unused row (check it)** (yellow): no good match; the most alike row that nothing else takes.
Each row stands in for one name only (the game gives a row to the first name it matches). Rows of the 17 names the game looks up without checking them at load (Northern Irish Group A-D, Elgin City, Peterhead...) are never suggested: the game gives those rows to their own names. You can type or pick any row of the database instead, and **Use the suggestions** puts them back. The row you choose gets the game's fixed rules of the old name (league size, promotion and relegation, cup rounds).

Where the names go: the exe keeps all its own texts; only the 4-byte addresses that point at a name change. The new names are written in the place of the texts of the "index.cpp" error box (33 KB of `.data` that only that box uses; the box now says "database name"). Nothing is added to the exe, so the year change, CM0102Patcher and the patches work on it as before. **Original names** points every name back at the exe's own text. The first change backs up the exe as for the other changes.

Checked: on 69 databases the game's own load (the original's load code run in the Unicorn emulator of the CM 01/02 Bosman Edition tests) shows no "index.cpp 5809" box after the suggestions are written, except CM 99-00, which has fewer colour and award rows than the exe needs (27 colours for 29, 390 awards for 417): rows have to be added to it first. Example: CM 70-71 v3 with the 1970 exe: 476 boxes before, 0 after (also without its own exe). Without the database's own exe, the suggestions are the names its maker chose for 3 of 4 names of the old databases (nations 100 %, awards 95 %, competitions 66 %, clubs 40 %) and 97 % for the Saturn patch databases.

## euro.cfg warning (1.9.3)
A yellow line in the Data box when the Data folder has no `euro.cfg` (the set-up of the European competitions; every database ships its own, and a missing or wrong one can stop a new game at "Initialising game data"). Not shown for a Bosman Edition exe.

## "Fix names" on a database with its maker's exe (1.9.2)
When the database comes with its own exe (or is one of the old databases the tool carries), "Fix names"
first warns that the names alone crash the game (Tasos: Saturn crashed) and offers "Make it from <that exe>".
When the opened exe itself already has a maker's code (Saturn's cm0102.exe: Tapani patch, its own key code),
the box says to use it as it is (the tool's name reading is not reliable for it) and "Fix names" asks first.

## Saturn and other databases with their own exe (1.9.1)
Saturn's databases need Saturn's code too ("Fix names" alone stops with date..cpp 114, Tasos's test). When
a database's own exe is next to yours (another name), the names box offers "Make it from <that exe>" even
when that exe looks for some names the database lacks (Saturn's does, and works).

## Patch check (1.9.0)
The tool looks in the exe for patch code that would crash the game or does not suit the database, whoever
wrote the patch (this tool, CM0102Patcher, a .patch file, the maker of a database). The result is shown
under "Game exe" and checked again on every exe the tool is about to write:
- A jump or call in the game's code that leads into the added part of the exe (or past its end) where there
  is nothing: a patch with a missing part, or a patch written to an exe that was not expanded. Such an exe
  is never written ("nothing was written"). Jumps that the original 3.9.68 code only seems to have there
  are known (hookfalse.json in cm0102-core). Every patch of the tool was also followed from its hooks
  (tools/build-deps.py, capstone): none jumps into code it does not bring.
- Load All Competitions with a start year before 2001: it sets
  up every competition of 2001, which an old database does not have (CM 70-71: asia_super_cup..cpp 209).
  Apply asks first; "Make it from <the database's exe>" leaves it out.

## The maker's code, read from the database's own exe (1.8.0)
A database's file only holds data (people, clubs, competitions and their names). The rules of its time
that its maker wrote into the exe (competition formats and dates, substitutes, points, hosts...) are code
and are not in the database. So the tool reads that code from the exe that comes with the database, as it
is now: when an exe next to the database has all its names, "Make it from <that exe>" makes your
cm0102.exe that exe with your patches on top (nothing kept in the tool goes out of date when the maker
changes the exe). The changes kept in the tool (below) are used only when the database's own exe is not
there.

## The exe of an old database, made from yours (1.7.0)
The tool carries the changes the makers of four old databases made to cm0102.exe 3.9.68
(data/dbcode/, made by tools/build-dbcode.js from their exes): CM 65-66 v.33 and v3, CM 70-71 v3, CM 77-78 v14 and v3
(v14 also with its "2 points for a win" exe) and CM 84-85. When the exe in the game folder does not have the names
of the database and one of these fits it (every name found), the "Database names" box offers
"Make the exe of ...". The tool then:
1. sets every byte it can change back to the original (data/pristine.json) and checks that this gives the
   untouched 3.9.68 exe (if the exe has changes of other tools, it says so and does nothing);
2. puts the maker's changes on it and checks that this gives the maker's exe byte for byte;
3. adds the patches that are on in your exe (options, extra patches, speed, currency, resolution, No CD),
   fitted around the maker's code; options the maker switched on stay on.
Checked: for all four databases the game's own load of the database runs without an error box; for 70-71
the result equals the maker's exe plus your patches.

## Names only where they are missing (1.7.0)
"Fix names" now changes only the places of the names that are missing (for CM 70-71 on the original exe:
561 places for 475 names). The new names go in one block in the added 2 MB part of the exe (the exe is
expanded first, as CM0102Patcher does), above every place other code keeps numbers in. The texts of the
"index.cpp" error box are not touched any more; an exe fixed by 1.4-1.6 gets them back when you fix or
restore its names again.

## A database's own exe (1.5.0)
Some databases come with an exe their maker built for them (CM 65-66, 70-71, 77-78, 84-85: about 190,000
bytes of the game's code changed, with dates and competitions; Saturn: 20,000-31,000). With those, fixing
the names in the original exe is not enough: the game then stops later with "date..cpp 114/121" or closes.
When the exe's names do not fit the database and an exe next to it has every name, the "Database names" box
says so and has a "Use ..." button that opens that exe in the tool.

Every change (start year, each option, each extra patch, speed, currency, resolution, No CD) is first tried
on a copy. It is written only where the exe still has the bytes of the original 3.9.68 exe
(data/pristine.json, made by tools/build-pristine.js) or bytes the tool itself writes for something that is
on; in the added 2 MB part only where it is still empty. Otherwise the option is greyed out
("other code here") or listed under "Not done". The start year stays as it is when its places hold other
code. Checked on CM 197071 Fast.exe with the options of a full set: 14 applied, 4 greyed out, the game's
own database load still reads the 70-71 database without an error.

## Patches fitted around other code (1.6.0)
When an option meets code of another patch or of a database's maker, the tool tries to fit it:
- a piece of it in the added 2 MB part whose place is taken is moved to an empty place above every place
  the other code keeps numbers in; its jumps and calls, and the jumps of its other pieces into it, are
  corrected (data/patchrel.json, made by tools/build-rel.py with capstone, lists where they are);
- in "Apply known bug fixes" (separate fixes) a fix whose place in the game's code is taken is left out,
  together with the pieces that jump into it.
The option then shows "(fitted around other code ...)", and after Apply "(on, fitted around other code)";
only the exe backup takes it out again. An empty place in the added part is only used when no other code
refers to an address within 256 bytes of it.
On CM 197071 Fast.exe: Idle sensitivity (2 pieces moved) and Bug fixes (1 of its fixes left out) now go
in. Allow closing game window and 7 substitutes do not: the maker changed the very same instructions.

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
npm test            # CM0102_EXE=<untouched cm0102.exe 3.9.68, with its Data folder> for the exe tests
                    # CMSY_TEST_DB=<Data folder of another database> also checks the names on it
npm run names -- <original cm0102.exe> <original Data> <CM Database Tool 3.0.18 src/core>   # data/names.json
npm run dist        # x64 portable exe
npm run dist:x32    # 32-bit portable exe
```
