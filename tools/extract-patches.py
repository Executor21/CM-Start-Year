# Makes data/patches.json from CM0102Patcher 2.33's Patcher.cs: the hex patches (and their reverse
# patches, key + "__reverse") that this tool uses.
# Usage: python tools/extract-patches.py <CM0102Patcher>/Patcher.cs data/patches.json
import re, sys, json

KEEP = ['tapanispacemaker', 'tapanieurofix', 'fixworldcuppre2000',
        'datecalcpatch', 'datecalcpatchjumps', 'comphistory_datecalcpatch',
        'addextraspaceheader', 'colouredattributes', 'hideprivatebids', 'disableunprotectedcontracts',
        'forceloadallplayers', 'changeregistrylocation', 'memorycheckfix', 'removemutexcheck',
        'addadditionalcolumns', 'addadditionalcolumns_italy', 'bugfixes', 'disablecdremove',
        'idlesensitivity', 'idlesensitivitytransferscreen', 'idlesensitivitytransferstatusscreen',
        'idlesensitivitydisciplinescreen', 'sevensubs', 'showstarplayers', 'disablesplashscreen',
        'allowclosewindow', 'regenfixes', 'jobsabroadboost', 'manageanyteam', 'remove3playerlimit',
        'tapaninewregencode', 'makeyourpotential200', 'positionintacticsview', 'to1280x800']
NO_REVERSE = {'tapanispacemaker', 'tapanieurofix', 'fixworldcuppre2000', 'addextraspaceheader', 'addadditionalcolumns_italy'}
lines = open(sys.argv[1], encoding='utf-8-sig').read().splitlines()
found = {}
for line in lines:
    m = re.match(r'\s*\{ "([a-z0-9_]+)",\s*new List<HexPatch>\s*\{(.*)\}\s*\},?\s*$', line)
    if not m:
        continue
    name = m.group(1)
    key = name if name not in found else name + '__reverse'   # second dictionary = ReversePatches
    body = m.group(2)
    items = re.findall(r'HexPatch\((0x[0-9A-Fa-f]+|\d+),\s*"([0-9A-Fa-f]*)"\)', body)
    if len(items) != body.count('HexPatch('):
        raise SystemExit('cannot read every patch of ' + name)
    found[key] = [[int(o, 0), h.lower()] for o, h in items]
out = {}
for k in KEEP:
    out[k] = found[k]
    if k not in NO_REVERSE:
        out[k + '__reverse'] = found[k + '__reverse']
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(out), 'lists')
