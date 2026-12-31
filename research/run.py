"""Run from repository root with python -m research.run."""
import csv
import json
from pathlib import Path
import numpy as np
from .model import MASK, fit, rollout, storm

OUT = Path('results')
TRAIN = [(i, p) for i, p in enumerate([45, 60, 75, 90, 105, 120])]
TEST = [(101, 65), (102, 85), (103, 110), (104, 120), (105, 150), (106, 180)]


def area(h):
    return int((h >= 50).sum())*4


def main():
    OUT.mkdir(exist_ok=True)
    samples = []
    for seed, peak in TRAIN:
        rollout(storm(seed, peak), samples=samples)
    model = fit(samples)
    np.savez(OUT/'weights.npz', w=model[0], beta=model[1])
    rows = []
    for seed, peak in TEST:
        rain = storm(seed, peak)
        cases = []
        for upgrade in (False, True):
            ref = rollout(rain, upgrade=upgrade)
            cases.append(dict(reference=ref, learned=rollout(rain, upgrade=upgrade, model=model),
                              linear=rollout(rain, upgrade=upgrade, linear=True),
                              local=rollout(rain, upgrade=upgrade, local=True),
                              dry=np.zeros_like(ref)))
        for name in cases[0]:
            for t in (15, 30, 60):
                actual, predicted = [[c[key][t] for c in cases] for key in ('reference', name)]
                mae = np.mean([abs(a-b)[MASK].mean() for a,b in zip(actual,predicted)])
                def effect(pair):
                    return area(pair[0])-area(pair[1])
                rows.append(dict(seed=seed, peak=peak, minute=t, model=name,
                                 mae_mm=round(float(mae), 4), saved_m2=effect(predicted),
                                 effect_error_m2=abs(effect(predicted)-effect(actual))))
        if seed == 103:
            replay = dict(rain=rain.round(1).tolist(), mask=MASK.tolist(),
                          cases=[{k:v.round(2).tolist() for k,v in c.items()
                                  if k in ('reference','learned')} for c in cases])
            (OUT/'replay.js').write_text('const replay='+json.dumps(replay,separators=(',',':')))
    with (OUT/'metrics.csv').open('w', newline='') as f:
        writer = csv.DictWriter(f, rows[0].keys(),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    for name in cases[0]:
        subset = [r for r in rows if r['minute']==60 and r['model']==name]
        print(name, *(round(float(np.mean([r[k] for r in subset])),3)
                      for k in ('mae_mm','effect_error_m2')))


if __name__ == '__main__':
    main()
