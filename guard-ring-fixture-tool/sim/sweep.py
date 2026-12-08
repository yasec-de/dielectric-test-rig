from guard_sim import solve
import json, itertools
res = []
for t in (5, 10, 15):
    for er in (1.0, 3.6):
        for border, gh in ((0.5, 0.5), (9.0, 1.0)):
            ref = solve(t, w=6 * t, border=border, gh=gh, er_s=er)
            for k in (0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4):
                w = k * t
                if w - border < 1: continue
                c = solve(t, w=w, border=border, gh=gh, er_s=er)
                res.append(dict(t=t, er=er, border=border, k=k, w=w, dev=(c / ref - 1) * 100))
                print(t, er, border, k, '%.3f' % res[-1]['dev'], flush=True)
json.dump(res, open('sweep.json', 'w'))
