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
