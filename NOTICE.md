# Notices

CM Start Year code: MIT licence, Executor21.

The exe sites and fixes of the start year come from the "Change Start Year" option of CM0102Patcher 2.33
by Nick (https://github.com/nckstwrt/CM0102Patcher), with credit there to Tapani, JohnLocke, Saturn, xeno,
MadScientist and the champman0102.co.uk community. `data/patches.json` holds hex patches copied from its
Patcher.cs.

Championship Manager 01/02 is a trademark of its owners. cm0102.exe is not included. `data/original.json`
holds only the few hundred original bytes at the places a start-year change writes, so the change can be undone.

From 1.1.0: the options, screen resolution (`data/resolution.json`), NO-CD, Data date shift and picture
resizing follow CM0102Patcher 2.33 (PatcherForm.cs, ResolutionChanger.cs, NoCDPatch.cs, YearChanger.cs,
RGNConverter.cs). `data/misc-makeexerequireadmin.json` is its Misc Patches/MakeExeRequireAdmin.patch.
`data/external.json` holds the bytes of the third-party patches "Assistant Pick IX Button",
"Find Player Search - School - PA180U19 / PA180U21" and "Load All Competitions", by their authors
(the .patch files are in `data/external/`).

From 1.4.0 ("Database names"): `data/names.json` holds, from the original cm0102.exe 3.9.68 and its Data folder,
the names the game looks up at load (the list of CM Database Tool 3.0.18, made with the key table of the
CM 01/02 Bosman Edition source by maxevans60, GPL-3: only the names and their places are used, no code),
the places in the exe that point at them, and the names of the original database (used to see which row
of another database took an original row's place).

1.6.0: data/pristine.json holds bytes of the original cm0102.exe 3.9.68 only at the places this tool can
write (tools/build-pristine.js); data/patchrel.json lists the jump places inside CM0102Patcher's and the
.patch files' code pieces (tools/build-rel.py).

1.7.0: data/dbcode/ holds the changes that the makers of the CM 65-66 v.33, CM 70-71 v3, CM 77-78 v14 and
CM 84-85 databases (champman0102 community) made to cm0102.exe for their databases, taken from the exes
that come with those databases (CM65-66 Normal.exe, CM 197071 Normal.exe, cm77 Normal.exe,
cm77 - Fast 2 Points.exe, cm84 - Normal.exe). All credit for them goes to those makers.
