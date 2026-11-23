"""Opt-in real-audio verification. Inputs and outputs stay out of source control."""
import sys, os, json, time, hashlib, argparse
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import essentia.standard as es
from separation import vocal_stem
from melody import extract
parser=argparse.ArgumentParser(description='Offline checks on two explicitly permitted nonparticipant vocal recordings; no accuracy claim.')
parser.add_argument('inputs',nargs=2,type=Path)
parser.add_argument('--permitted',action='store_true',required=True,help='Confirm permission to process these verification inputs')
parser.add_argument('--out',type=Path,default=ROOT/'reference/sprint2-verification')
args=parser.parse_args()
home=args.out; home.mkdir(parents=True,exist_ok=True)
(home/'inputs').mkdir(exist_ok=True)
records=[]
for number in [1,2]:
    source=args.inputs[number-1]
    audio=es.MonoLoader(filename=str(source),sampleRate=44100)()
    # A reproducible excerpt of actual licensed vocal music, not synthetic pitch truth.
    excerpt=audio[30*44100:60*44100]
    clip=home/f'inputs/public-0{number}-30s.wav'
    es.MonoWriter(filename=str(clip),sampleRate=44100,format='wav')(excerpt)
    start=time.monotonic()
    with vocal_stem(clip,f'p9{number}',consent=True,timeout=300) as (stem,meta):
        separated=es.MonoLoader(filename=str(stem),sampleRate=44100)()
        rec={'input':f'public-0{number}', 'input_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
             'excerpt_seconds':[30,60], 'duration_seconds':len(excerpt)/44100,
             'separation_seconds':round(time.monotonic()-start,3),'provenance':meta,
             'finite_samples':bool(np.isfinite(separated).all()),
             'stem_duration_seconds':len(separated)/44100,
             'stem_equals_mix':bool(np.array_equal(separated,excerpt)),
             'stem_peak':float(np.max(abs(separated))), 'candidates':[]}
        for method in ['yin','melodia']:
            then=time.monotonic(); result,evidence=extract(stem,30,meta,method=method)
            rec['candidates'].append({'method':method,'seconds':round(time.monotonic()-then,3),
                'available':result['available'],'phrase_count':len(result.get('phrases',[])),
                'reason':result.get('reason_if_unavailable')})
            (home/f'public-0{number}-{method}.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
            (home/f'public-0{number}-{method}.raw.json').write_text(json.dumps(evidence,allow_nan=False)+'\n')
        stem_path=stem
    rec['stem_cleaned']=not stem_path.exists(); records.append(rec)
    (home/'vocal-benchmark.json').write_text(json.dumps(records,indent=2)+'\n')
    print(json.dumps(rec),flush=True)
