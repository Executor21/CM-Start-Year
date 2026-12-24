# Builds data/patchdeps.json: for every patch the tool can switch on (CM0102Patcher options and the
# extra .patch files), the jumps and calls in its code that can really run (followed from the places
# where the patch hooks into the game's code) and that lead into the added part (".nick") outside the
# patch's own bytes. Such a jump needs code that something else puts there; if that place is empty,
# the game crashes when it gets there. The tool checks these places in the exe (cm0102-core, src/exe/core/check.js).
# Needs capstone. Usage: node -e "..." > /tmp/opts.json is done by the script itself through node.
import json, os, subprocess, capstone
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..')
P = json.load(open(os.path.join(root, 'data', 'patches.json')))
E = json.load(open(os.path.join(root, 'data', 'external.json')))
REL = json.load(open(os.path.join(root, 'data', 'patchrel.json')))
opts = json.loads(subprocess.check_output(['node', '-e',
    "const pt=require('./src/cm0102-core/exe/core/patcher');console.log(JSON.stringify(pt.OPTIONS.map(o=>({id:o.id,keys:[...o.patches,...(o.alsoOn||[])]}))))"], cwd=root))
NF, NV, NEND = 0x6dc000, 0xde7000, 0x8dc000
va = lambda o: o - NF + NV if o >= NF else o + 0x400000
fo = lambda v: v - NV + NF if v >= NV else v - 0x400000
md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
md.detail = True

def deps(pieces):
    img = {}
    for o, b in pieces:
        for i, x in enumerate(b): img[o + i] = x
    def code_at(o):
        out = bytearray()
        while o + len(out) in img and len(out) < 4096: out.append(img[o + len(out)])
        return bytes(out)
    starts, seen, found = [], set(), {}
    # hooks: jumps/calls in the patch's pieces in the game's own code
    for o, b in pieces:
        if o >= NF: continue
        for i in md.disasm(bytes(b), va(o)):
            if (i.group(capstone.CS_GRP_JUMP) or i.group(capstone.CS_GRP_CALL)) and i.operands and i.operands[0].type == capstone.x86.X86_OP_IMM:
                t = i.operands[0].imm
                if NV <= t < NV + 0x200000:
                    if fo(t) in img: starts.append(t)
                    else: found[t] = i.address
    while starts:
        v = starts.pop()
        if v in seen: continue
        seen.add(v)
        data = code_at(fo(v))
        for i in md.disasm(data, v):
            if (i.group(capstone.CS_GRP_JUMP) or i.group(capstone.CS_GRP_CALL)) and i.operands and i.operands[0].type == capstone.x86.X86_OP_IMM:
                t = i.operands[0].imm
                if NV <= t < NV + 0x200000:
                    if fo(t) in img: starts.append(t)
                    elif t not in found: found[t] = i.address
            if i.mnemonic in ('ret', 'retn', 'jmp', 'int3', 'hlt') : break
    return [[f, t] for t, f in sorted(found.items())]

hx = lambda h: bytes.fromhex(h)
out = {}
for o in opts:
    pieces = [(x, hx(h)) for k in o['keys'] for x, h in P[k]]
    d = deps(pieces)
    if d: out[o['id']] = d
for k in E:
    pieces = [(x, hx(h)) for x, h in REL['_runs'][k]]
    d = deps(pieces)
    if d: out['ext:' + k] = d
json.dump(out, open(os.path.join(root, 'data', 'patchdeps.json'), 'w'))
for k, v in out.items(): print(k, [(hex(a), hex(b)) for a, b in v])
print(len(out), 'patches need code outside their own bytes')
