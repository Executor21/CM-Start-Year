# Changelog — CM Start Year

## 3.1
- **The real season of a database is recommended as its start year.** The updates of Nick, Saturn and Tapani hold the players of 2008 to 2026 with births moved back to 2001. The program finds the season from these births, says it, and has a button for it, marked Recommended. When the season cannot be found, it says so and does not guess.
- **Start in 2005, 2009, 2013, 2017, 2021 or 2025: the first World Cup has its 32 real nations,** with the real holder and host. Before, the game stopped at `world_cup..cpp 1438`, had some nations twice, or took the rest from the start of the alphabet. An exe that got such a start year from an older version is found by Check And Fix and repaired with one button. Start a new game after it: a saved game is not repaired.
- **Start in 1993:** Greece, Turkey, Finland, Poland, Russia, Croatia, Ireland, Northern Ireland, Wales, Australia and South Korea are on the screen of the leagues again. The exe hid them.
- Built on cm0102-core 3.7.

## 3.0
- **New, Check And Fix:** when an exe is opened, everything that is wrong with it and with its database is in one list, each with its ways out in plain words and one marked Recommended. "Do All Recommended" does them all as one change. It finds: a database that needs the code of its maker, names that are missing, a start year that is not whole, Load All Competitions with an old season, a database of an older season with an exe that starts in 2001, code that jumps into nothing, files that are missing.
- **New, Undo Last Change** (Ctrl+Z): puts back the exe and the Data files together, as they were before the last change.
- **Greek.** The whole window, the menu and the questions. English stays the default: choose EN or ΕΛ at the top right, or View. The names of the patches stay in English.
- **CM 65-66 v3 and CM 77-78 v3:** the exe of these two databases can be made from yours, also when their own exe is not there. The older versions are still known.
- **Ages On The First Day** and the warning for under-21 sides now also work with databases in the newer layout of staff.dat (Tapani, Saturn, Nick and all the old seasons). Before, the lines were missing there.
- **Fix:** an exe made from Saturn's own exe was asked to be made from it again.
- **Faster:** a database with missing names is checked in 2 seconds instead of 15.
- A guide (How To Use, F1), and dark or light theme at the top right.
- Tried with 38 databases, from 1965-66 to October 2026, outside Windows. Built on cm0102-core 3.2.

## 2.9
- **Fix, Start Years Before 1980:** the game does not read the fixtures of a season before 1980. It showed no error, but no league match was played until 1980 and the tables stayed at zero. All league matches are now played from the first season.
- **Fix, World Cup Qualifiers Before 2001:** the first qualifiers of Europe, South America and Asia now fit every start year before 2001. Before, with many start years some of them were not played until 2004 (1990: Europe, South America and Asia; 2000: Asia).
- An exe that already has an old start year gets both fixes with one Apply, and the window says when they are missing. Start a new game after it: a saved game is not repaired. Start years from 2001 on give the same exe as 2.8.
- Built on cm0102-core 2.8.

## 2.8
- **Fix, Start Years Before 2001:** the game has a fixed date, 1 January 1997, that means "long ago" in the transfer lists of the computer clubs. It now moves with the start year (1980: 1976). Before, in a game that started before 1997 those lists were never cleaned: coaches got into the places of the players, and the game could stop with "transfer_manager..cpp 10691". An exe that already has an old start year gets the fix with one Apply. Start years from 2001 on give the same exe as 2.7.
- **Database Names:** the list stays as wide as its frame.
- Built on cm0102-core 2.0.

## 2.7
- **Fix, Names In The Exe:** a new name for the award "French Second Division Team of the Week" also changed 4 bytes of the game's code (file address 0xc61dd, the seeding of the South American cups). That address and 15 others that only looked like a name are out of the list.
- **Database Names:** the list of rows under a name opens whole, from A to Z, with a scroll bar, at the row chosen now. Typing makes it shorter; the arrow keys, Page Up / Page Down and Enter work too.
- Built on cm0102-core 1.6.

## 2.6
- **Fix, Delete Later History:** the rows of the nation competitions are numbered again also when only club rows were deleted.
- **Fix:** when a Data file cannot be written, the files that were already changed go back to what they were.
- **Fix, Database Names:** a new name for the Belgian Third Division, the Swedish Second Division or the Portuguese Second Division B no longer renames another competition as well.
- Built on cm0102-core 1.4.

## 2.5
- No change for users: the patch check (`check.js`, with its list of known false jumps) now comes from the shared library cm0102-core 1.3 too; CM Patch Manager had an identical copy. Checked on the original 3.9.68 exe: every start year with every option, every patcher option, speed, currency, resolution and external patch give exactly the same bytes as 2.4 (and 2.3).

## 2.4
- No change for users: the patcher, guard, start-year and database-names code now come from the shared library cm0102-core 1.0 (`src/cm0102-core`, copied by its vendor script) instead of an own copy. Checked on the original 3.9.68 exe: every start year 1950-2100 with every option (date shift, keep history, titles), every patcher option, speed, currency, resolution and the external patches give exactly the same bytes as 2.3.

## 2.3
- **Under-21 Warning.** Before Apply, an in-app question appears when the chosen settings leave more large nations (more than 500 people) with fewer than 16 players for their under-21 side than in 2001. The game gives those sides no stand-in players, so a match stops with "virtual_staff..cpp 195" / "match_eng..cpp 612" and the game crashes. You can cancel or apply anyway.

## 2.2
- **Delete The History** now works for any start year, not only before 2001. It deletes the rows that end up after the start year, counting what the exe's date-shift code adds while the game loads (so a 2016 start with kept or shifted history deletes the right rows).
- **Move Only The Competition History Dates** by N years (minus = back): a new mode that moves only the club, nation and staff competition histories in the Data folder; people, contracts, player career histories and the exe stay. Nation competitions move in whole 4-year cycles.

## 2.1
- **Keep The Years Of Competition History.** New tick box for "As CM0102Patcher Does It" and "Move Only The Data Dates": the winners of leagues, cups and awards (club, nation and staff competition histories) stay in their real years instead of moving with the start year, so a 2016 start no longer shows winners up to 2030. From 2002 on the exe is made without CM0102Patcher's competition-history hook (the tick shows again when you open such an exe); with Data moved, the three competition history files are left alone while people, contracts and player career histories move.

## 2.0
- **Windows 7 / 8 / 8.1 builds** (Electron 22, the last version that runs there): `... Win7 x64.exe` and `... Win7 x32.exe` next to the normal ones. Same program and version; build them with `npm run dist:win7`.
- **One look for all the tools.** The same About window everywhere (name, version, short description, free and open source note with a link to the repository, and `© 2026 Executor21` last). Every label, button and heading starts each word with a capital letter, menus included.
- Links in About open in the browser. Rounded version number (2.0).

## 1.9.3
- euro.cfg warning: a yellow line in the Data box when the Data folder has no `euro.cfg`. Not shown for a Bosman Edition exe.

## 1.9.2
- "Fix names" on a database that comes with its maker's exe first warns that names alone crash the game and offers "Make it from <that exe>". When the opened exe already has a maker's code (Saturn), the box says to use it as it is.

## 1.9.1
- Saturn and other databases with their own exe: when a database's own exe is next to yours, the names box offers "Make it from <that exe>" even if that exe looks for some names the database lacks.

## 1.9.0
- Patch check: finds patch code that would crash the game or does not suit the database (jumps into empty added code, Load All Competitions before 2001). Checked again on every exe the tool writes; such an exe is never written.

## 1.8.0
- The maker's code is read from the database's own exe: "Make it from <that exe>" makes your exe that exe with your patches on top.

## 1.7.0
- The exe of an old database can be made from yours (CM 65-66, 70-71, 77-78, 84-85; data/dbcode/).
- "Fix names" changes only the places of missing names; the new names go in one block in the added 2 MB part.

## 1.6.0
- Patches fitted around other code (pieces moved to empty places, jumps corrected; bug fixes that meet other code are left out).

## 1.5.0
- A database's own exe: "Use ..." button when an exe next to the database has every name.
- Guard: every change is tried on a copy and written only where the exe still has the original 3.9.68 bytes (data/pristine.json) or bytes the tool wrote itself; otherwise the option is greyed out or listed under "Not done".

## 1.4.0
- "Database names" box and "Fix names" dialog: the exe's key names are fixed against any database (index.cpp 5809). "Original names" restores.

## 1.3.0
- Extra patches Allow Very Young Players, Allow Very Old Players, Allow Young And Old Staff; the ages panel uses the ticked limits.

## 1.2.3
- Club count in the ages panel.

## 1.2.2
- In-app confirm dialogs.

## 1.2.1
- The screen counts large nations whose U21 side would have no players (the cause of virtual_staff..cpp 195 / match_eng..cpp 612).

## 1.2.0
- Mode "data" (exe untouched, Data dates moved by X, officials.dat too); "only" mode no longer touches Data. Nation history in whole 4-year steps. Age check on screen.

## 1.1.0
- Year mode "only" or "patcher" (dates move). History rows after the start year are deleted when the start year is before 2001.
- All CM0102Patcher options (speed, currency, resolution, NO-CD, on/off list), writing only changed ones. Extra patches Assistant Pick IX, School PA180U19/U21, Load All Competitions.
- Data/"CM Start Year.json" marker and Data backups.

## 1.0.0
- First version: changes only the start year in cm0102.exe (3.9.68); Data is never touched. Undo restores only bytes the tool wrote. Optional season texts.
