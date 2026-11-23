"""Generate clearly labelled synthetic visual checks, outside real results/data.

python3 tests/render_fixtures.py /private/tmp/umuse-visual-check
Normal build.py rejects this fixture wrapper. It never looks up participant identity.
"""
import copy
import json
from pathlib import Path
import sys
from test_sprint2 import fixture, melodic_fixture, ROOT
from check import check


def render(destination):
    destination.mkdir(parents=True, exist_ok=True)
    variants = {'available': melodic_fixture(), 'unavailable': fixture()}
    partial = melodic_fixture()
    partial['music']['melody']['phrases'][0]['range'] = {
        'available': False, 'reason_if_unavailable': 'Synthetic check: range deliberately unavailable.'}
    variants['partial'] = partial
    for name,data in variants.items():
        assert not check(data), check(data)
        wrapper = {'verification_fixture': 'SYNTHETIC UI CHECK — NO ARTIST RECORDING', 'payload': data}
        (destination/f'{name}.fixture.json').write_text(json.dumps(wrapper,indent=2)+'\n')
        assert check(wrapper), 'Production validator must reject fixture wrappers.'
        template = (ROOT/'template.html').read_text()
        for marker,file in [('/* __READING_CSS__ */','reading.css'),('/* __READING_JS__ */','reading.js')]:
            template=template.replace(marker,(ROOT/'web/static'/file).read_text())
        template=template.replace('/* __UMUSE_DATA__ */','const DATA = '+json.dumps(data)+'; const IDENTITY = null;')
        template=template.replace('<body>','<body><p style="background:#fff;color:#111;padding:20px;text-align:center">SYNTHETIC VISUAL CHECK — NO ARTIST RECORDING</p>')
        (destination/f'{name}.html').write_text(template)
    return destination


if __name__=='__main__':
    print(render(Path(sys.argv[1])))
