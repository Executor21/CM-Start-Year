# Makes data/external.json and data/misc-makeexerequireadmin.json from the .patch files in data/external.
# A .patch line is "OFFSET: OLD NEW" (fc /b) or "0xOFFSET 0xOLD 0xNEW"; offsets are file offsets.
import re, json, os, sys
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')

def load(path):
    out = []
    for line in open(path, encoding='latin-1'):
        s = line.strip()
        if not s or s.startswith('/') or s.startswith('#'):
            continue
        m = re.match(r'^(?:0x)?([0-9a-fA-F]+):?\s+(?:0x)?([0-9a-fA-F]{1,2})\s+(?:0x)?([0-9a-fA-F]{1,2})$', s)
        if not m:
            raise SystemExit('unknown line in %s: %s' % (path, s))
        out.append([int(m.group(1), 16), int(m.group(2), 16), int(m.group(3), 16)])
    return out

# Assistant Pick IX Button: its author's exe already had other code at file 0x7f50e2 (memory 0xf000e2, a
# hook for the Insert key that is not in CM0102Patcher or in this patch). The patch turns those 4 bytes
# into a jump to its own Insert-key code. In any other exe they are zeros nothing jumps to, so they are
# left out: writing them changes nothing that runs, and undoing them would write the author's bytes.
SKIP = {'Assistant Pick IX Button': {0x7f50e2, 0x7f50e3, 0x7f50e4, 0x7f50e5}}
EXT = {
    'assistantpick': ('Assistant Pick IX Button', 'Assistant Pick IX Button.patch', True),
    'school19': ('Find Player Search - School - PA180U19', 'Find Player Search - School - PA180U19.patch', False),
    'school21': ('Find Player Search - School - PA180U21', 'Find Player Search - School - PA180U21.patch', False),
    'loadallcomps': ('Load All Competitions', 'Load All Competitions.patch', False),
    'veryyoung': ('Allow Very Young Players', 'Allow Very Young Players.patch', False),
    'veryold': ('Allow Very Old Players', 'Allow Very Old Players.patch', False),
    'staffages': ('Allow Young And Old Staff', 'Allow Young And Old Staff.patch', False),
}
out = {}
for k, (label, f, expand) in EXT.items():
    b = [e for e in load(os.path.join(here, 'external', f)) if e[0] not in SKIP.get(label, ())]
    out[k] = {'label': label, 'file': f, 'expand': expand, 'bytes': b}
    print(k, len(b))
json.dump(out, open(os.path.join(here, 'external.json'), 'w'), separators=(',', ':'))
m = load(os.path.join(here, 'external', 'MakeExeRequireAdmin.patch'))
json.dump(m, open(os.path.join(here, 'misc-makeexerequireadmin.json'), 'w'), separators=(',', ':'))
print('makeexerequireadmin', len(m))
