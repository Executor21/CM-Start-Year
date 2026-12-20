# Builds data/patchrel.json: for every piece of a patch that lies in the added 2 MB part of the exe
# (".nick", file 0x6dc000 = memory 0xde7000), the places of its relative jumps and calls, so that the
# tool can move the piece when that place is taken by other code. Needs capstone (pip install capstone).
# Usage: python3 tools/build-rel.py
import json, os, capstone
here = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(here, '..', 'data', 'patches.json')))
E = json.load(open(os.path.join(here, '..', 'data', 'external.json')))
NICK_FILE, NICK_VA = 0x6dc000, 0xde7000
md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
md.detail = True

def rels(off, data):
    va = off - NICK_FILE + NICK_VA
    out = []; end = 0
    for i in md.disasm(data, va):
        end = i.address - va + i.size
        if i.group(capstone.CS_GRP_JUMP) or i.group(capstone.CS_GRP_CALL):
            op = i.operands[0] if i.operands else None
            if op is not None and op.type == capstone.x86.X86_OP_IMM:
                if i.size >= 5 and i.bytes[0] in (0xe8, 0xe9) or (i.bytes[0] == 0x0f and 0x80 <= i.bytes[1] <= 0x8f):
                    out.append(i.address - va + i.size - 4)
                else:
                    out.append(-(i.address - va + i.size - 1))   # short jump: one byte, kept if the target moves too
    return out, end == len(data)

def runs_of(ext):
    # the .patch files list only bytes that change: in the added part (zeros before) a gap of a few
    # bytes is zeros in the patched code too
    runs = []
    for o, old, nw in ext['bytes']:
        if runs:
            end = runs[-1][0] + len(runs[-1][1])
            if end == o: runs[-1][1].append(nw); continue
            if o >= NICK_FILE and end >= NICK_FILE and o - end <= 16:
                runs[-1][1].extend([0] * (o - end) + [nw]); continue
        runs.append([o, [nw]])
    return [[o, bytes(b).hex()] for o, b in runs]

out = {}
def add(key, entries):
    lst = []
    for k, (o, h) in enumerate(entries):
        if o < NICK_FILE: continue
        r, whole = rels(o, bytes.fromhex(h))
        lst.append({'i': k, 'rel': r, 'whole': whole})
    if lst: out[key] = lst
for k, v in P.items():
    if not k.endswith('__reverse'): add(k, v)
for k, v in E.items(): add('ext:' + k, runs_of(v))
out['_runs'] = {k: runs_of(v) for k, v in E.items()}
json.dump(out, open(os.path.join(here, '..', 'data', 'patchrel.json'), 'w'))
print(len(out), 'patches with pieces in the added part;', sum(1 for k, v in out.items() if k != '_runs' for x in v if not x['whole']), 'pieces not whole instructions')
