"""Synthetic mechanics tests; none of these values are participant findings."""
import copy
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from check import check
from melody import summarise
import separation
import structure
import numpy as np


def fixture():
    off = {'available': False, 'reason_if_unavailable': 'Not measured in this synthetic verification.'}
    return {'track': {'code': 'p99', 'duration_seconds': 12, 'analysed_on': '2026-11-23',
                      'pipeline': 'Synthetic verification; not an artist recording.'},
            'music': {k: copy.deepcopy(off) for k in ['harmony','structure','groove','melody']},
            'comparisons': copy.deepcopy(off), 'population_context': copy.deepcopy(off)}


def melodic_fixture():
    d = fixture()
    times = np.arange(0, 4, .01)
    hz = np.repeat([220., 246.94165, 261.62556, 293.66477], 100)
    d['music']['melody'] = summarise(times, hz, 12, extractor='Essentia PitchYinProbabilistic',
        version='synthetic-test', separator={'version': 'synthetic-test', 'model': 'htdemucs'})
    return d


class MelodyValidationTests(unittest.TestCase):
    def test_legacy_and_available(self):
        self.assertEqual(check(fixture()), [])
        d = melodic_fixture()
        self.assertEqual(check(d), [])
        p = d['music']['melody']['phrases'][0]
        self.assertEqual(p['density']['note_count'], 4)
        self.assertAlmostEqual(p['range']['span_semitones'], 5, places=2)
        self.assertEqual(p['contour']['direction'], 'rising')

    def test_silence_and_gaps(self):
        t = np.arange(0, 4, .01)
        self.assertFalse(summarise(t, np.zeros_like(t), 4, extractor='test', version='test', separator={})['available'])
        hz = np.r_[np.full(50,220.),np.full(50,260.),np.zeros(100),np.full(100,330.),np.full(100,440.)]
        m = summarise(t,hz,4,extractor='Essentia PitchYinProbabilistic',version='test',separator={'version':'test','model':'htdemucs'})
        self.assertEqual(len(m['phrases']), 2)
        self.assertEqual(m['phrases'][1]['start_seconds'], 2)

    def test_partial_features_and_invalid_values(self):
        d = melodic_fixture(); p = d['music']['melody']['phrases'][0]
        p['range'] = {'available':False,'reason_if_unavailable':'No usable range in this verification.'}
        self.assertEqual(check(d), [])
        cases = [('start_seconds',float('nan')),('end_seconds',20),('start_seconds',-1)]
        for name,value in cases:
            x=copy.deepcopy(d); x['music']['melody']['phrases'][0][name]=value
            self.assertTrue(any(name in e for e in check(x)))
        x=copy.deepcopy(d); x['music']['melody']['source']['covers_seconds']=[0,1]
        self.assertTrue(any('coverage' in e for e in check(x)))
        x=copy.deepcopy(d); x['music']['melody']['phrases'][0]['density']['note_count']=True
        self.assertTrue(any('note_count' in e for e in check(x)))
        x=copy.deepcopy(d); x['music']['melody']['phrases'][0]['density']['denominator']='voiced_seconds'
        self.assertTrue(any('denominator' in e for e in check(x)))

    def test_missing_fields_and_unknown_payload(self):
        for name in ['tool','separator','model','settings','covers_seconds']:
            x=melodic_fixture(); del x['music']['melody']['source'][name]
            self.assertTrue(any(name in e for e in check(x)))
        x=melodic_fixture(); x['music']['melody']['confidence']=.99
        self.assertTrue(any('confidence' in e for e in check(x)))
        x=melodic_fixture(); x['music']['melody']['phrases']*=2
        self.assertTrue(any('non-overlapping' in e for e in check(x)))
        x=melodic_fixture(); x['music']['melody']['phrases'][0]['contour']['direction']='happy'
        self.assertTrue(any('direction' in e for e in check(x)))


class SeparationTests(unittest.TestCase):
    def test_flags_permission_cleanup_and_failure(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(separation,'DATA_ROOT',Path(temp)):
            with patch.dict(os.environ,{},clear=True):
                self.assertFalse(separation.melody_enabled())
                with self.assertRaises(separation.SeparationError):
                    with separation.vocal_stem(Path('test.wav'),'p99',consent=True): pass
            with patch.dict(os.environ,{'UMUSE_SEPARATION':'1','UMUSE_MELODY':'1'}):
                with self.assertRaises(separation.SeparationError):
                    with separation.vocal_stem(Path('test.wav'),'p99'): pass
                def fake(source,dest,timeout):
                    dest.write_bytes(b'synthetic stem'); return {'tool':'Demucs','version':'test'}
                with patch.object(separation,'run_worker',side_effect=fake):
                    with self.assertRaises(RuntimeError):
                        with separation.vocal_stem(Path('test.wav'),'p99',consent=True) as (stem,_):
                            self.assertEqual(stem.stat().st_mode & 0o777,0o600)
                            raise RuntimeError('test extraction failure')
                    self.assertFalse(stem.exists())
                with patch.object(separation,'run_worker',side_effect=separation.SeparationError('Missing model')):
                    with self.assertRaises(separation.SeparationError):
                        with separation.vocal_stem(Path('test.wav'),'p99',consent=True): pass
                self.assertEqual(list((Path(temp)/'work').iterdir()),[])
                separation.record_permission('p99',True)
                record=Path(temp)/'consents/p99.jsonl'
                self.assertEqual(record.stat().st_mode & 0o777,0o600)
                self.assertTrue(json.loads(record.read_text())['vocal_analysis_requested'])
                with self.assertRaises(separation.SeparationError): separation.record_permission('../escape',True)

    def test_worker_timeout_kills_process(self):
        import subprocess
        proc=unittest.mock.Mock(pid=1234)
        proc.communicate.side_effect=[subprocess.TimeoutExpired('worker',.01),('','')]
        with patch.object(separation.subprocess,'Popen',return_value=proc), patch.object(separation.os,'killpg') as kill:
            with self.assertRaisesRegex(separation.SeparationError,'time limit'):
                separation.run_worker(Path('test.wav'),Path('stem.wav'),.01)
            kill.assert_called_once()


class StructureTests(unittest.TestCase):
    def test_timbre_is_optional_and_not_a_repeat_feature(self):
        x=np.tile(np.array([1.,0.,0.]),(32,1)); edges=np.arange(33,dtype=float)
        same, settings=structure.boundary_features({},x,edges)
        self.assertIs(same,x); self.assertEqual(settings,{})
        frames=np.r_[np.zeros((16,2)),np.ones((16,2))]
        raw={'boundary_timbre':{'frames':frames,'hop_seconds':1,'frame_centre_seconds':.5,'tool':'Essentia MFCC'}}
        fused,settings=structure.boundary_features(raw,x,edges)
        self.assertEqual(fused.shape,(32,5))
        self.assertFalse(np.array_equal(fused[0],fused[-1]))
        self.assertEqual(settings['timbre_weight'],structure.TIMBRE_WEIGHT)
        self.assertTrue(np.array_equal(x[0],x[-1]))

    def test_short_track_settings_are_json_finite(self):
        raw={'duration_seconds':4.,'beats_seconds':[.5,1,1.5,2,2.5,3,3.5],
             'hpcp_frames':[[1.,0.,0.]]*90,'hpcp_hop_seconds':.04644,'bpm':120}
        d=fixture(); d['track']['duration_seconds']=4
        result=structure.structure(raw,d)
        json.dumps(result,allow_nan=False)
        self.assertEqual(check(result),[])

class PipelineFallbackTests(unittest.TestCase):
    def test_separation_failure_preserves_valid_reading_and_sketch_skips_matching(self):
        import pipeline
        d=fixture()
        with tempfile.TemporaryDirectory() as temp, patch.object(pipeline,'RAW',Path(temp)/'raw'), \
             patch.object(pipeline,'RESULTS',Path(temp)/'results'), \
             patch.object(pipeline,'analyse',return_value={'duration_seconds':12}), \
             patch.object(pipeline,'convert',side_effect=lambda r:(copy.deepcopy(d),[],[])), \
             patch.object(pipeline,'structure',side_effect=lambda r,data:data), \
             patch.object(pipeline.billboard,'compare') as billboard, \
             patch.object(pipeline.harmonix,'compare') as harmonix, \
             patch.dict(os.environ,{'UMUSE_SEPARATION':'1','UMUSE_MELODY':'1'}), \
             patch.object(separation,'record_permission') as record, \
             patch.object(separation,'run_worker',side_effect=separation.SeparationError('Offline model missing')), \
             patch.object(separation,'DATA_ROOT',Path(temp)):
            result, problems = pipeline.run(Path('synthetic.wav'),'p99',vocal_consent=True,track_kind='sketch')
            self.assertEqual(problems,[])
            self.assertEqual(result['music']['harmony'],d['music']['harmony'])
            self.assertEqual(result['music']['melody']['reason_if_unavailable'],'Offline model missing')
            self.assertTrue((Path(temp)/'results/p99.json').exists())
            billboard.assert_not_called(); harmonix.assert_not_called()
            record.assert_called_once_with('p99',True)
            self.assertEqual(list((Path(temp)/'work').iterdir()),[])

    def test_invalid_results_do_not_replace_saved_reading(self):
        import pipeline
        d=fixture(); d['track']['duration_seconds']=-1
        with tempfile.TemporaryDirectory() as temp, patch.object(pipeline,'RAW',Path(temp)/'raw'), \
             patch.object(pipeline,'RESULTS',Path(temp)/'results'), \
             patch.object(pipeline,'analyse',return_value={'duration_seconds':12}), \
             patch.object(pipeline,'convert',return_value=(d,[],[])), \
             patch.object(pipeline,'structure',side_effect=lambda r,data:data), \
             patch.dict(os.environ,{'UMUSE_SEPARATION':'0','UMUSE_MELODY':'0'}):
            folder=Path(temp)/'results'; folder.mkdir(); target=folder/'p99.json'; target.write_text('existing valid result')
            result,problems=pipeline.run(Path('synthetic.wav'),'p99',track_kind='sketch')
            self.assertTrue(problems)
            self.assertEqual(target.read_text(),'existing valid result')

class RestartCleanupTests(unittest.TestCase):
    def test_expired_dead_owner_only(self):
        import time
        with tempfile.TemporaryDirectory() as temp, patch.object(separation,'DATA_ROOT',Path(temp)):
            root=Path(temp)/'work'; root.mkdir()
            for name,age,pid in [('p99-dead',1000,123),('p99-live',1000,456),('p99-recent',1,123),('unrelated',1000,123)]:
                folder=root/name; folder.mkdir()
                (folder/'owner.json').write_text(json.dumps({'pid':pid,'started_at':time.time()-age}))
                (folder/'vocals.wav').write_bytes(b'synthetic')
            def signal(pid,number):
                if pid==123: raise ProcessLookupError()
            with patch.object(separation.os,'kill',side_effect=signal): separation.cleanup_abandoned()
            self.assertFalse((root/'p99-dead').exists())
            for name in ['p99-live','p99-recent','unrelated']: self.assertTrue((root/name).exists())
