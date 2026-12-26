"""Rough check of a mutiny (design/mutiny.md), made while ticket 05 was resolved on 2026-12-26.

    python3 -I mutiny-rough-check.py 0        a few seconds. The number moves the dice

It takes _tools/economy.py, which plays Chapter 1 with the real prices, and adds in memory only: the need at home, its
two lines in trust, and what happens at trust 0. No file is changed. Left out: teams, letters, and what a parting does
to Earth's trust. Guessed: Newcomers claim everything at once, planners claim early only if Earth would starve badly.
"""
import sys, types
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]; FILE=ROOT/'_tools'/'economy.py'
RULES=dict(need=1,strict=0,answer='part',force=0,sealed=1,stores=1,homes=0,after=6,births=1,load=0,floor=1)
#  strict: a stop calms the crew only if nothing cost trust since the last one.  answer: part, promise or old (ship lost)
#  force: everybody loses half the crew at this stop.  sealed, stores, homes: the mercies of a parting.  after: trust then
def patched(rules,more=None):
    t=FILE.read_text(encoding='utf-8')
    def sub(a,b):
        nonlocal t; assert t.count(a)==1,(t.count(a),a); t=t.replace(a,b)
    sub("    focus = \"grow\"\n    before = staff()","    R = RULES; need, cols, angry, prev, due, promise, sealed, talks, part_t = 1, [], False, mood, None, 0, 0, 0, None\n"
        "    log.update(kids=0, hurried=0, talks=0, parted=0, unrest=0, turns=0, after=0, again=0, small=0)\n    focus = \"grow\"\n    before = staff()")
    # arriving: children are lost, a parting that was announced happens
    sub("            log[\"stops\"] += 1\n","""            log["stops"] += 1
            if R['need']:
                lost_now = {3: 1, 4: 2, 5: 3}.get(need, 0); log['kids'] += lost_now
                if lost_now and zone < 2: mood -= 1; angry = True
                if need >= 5:
                    c = next((c for c in cols if not c[2]), None)
                    if c: c[2] = 1; need -= max(1, c[1] - 1); mood -= zone > 0
            if R['force'] == log['stops']: due = log['stops']
            if due is not None and log['stops'] >= due and crews > 3:
                go = max(0, min(crews // 2, crews - R['floor'])); crews -= go; log['parted'] += 1; log['small'] = crews
                if R['stores']: have = {k: v - v // (4 - R['stores'] if R['stores'] > 1 else 2) if R['stores'] < 3 else v for k, v in have.items()}
                else: have = {k: v // 3 for k, v in have.items()}
                if R['homes'] and built['homes'] > 1: built['homes'] -= 1; hull -= 1
                due, mood, angry, promise, part_t = None, R['after'], False, 0, t
                sealed = max(0, sum(built[k] for k in ('farm', 'reactor', 'workshop', 'lab')) - crews) if R['sealed'] else 0
""")
    sub("            if not hungry_lately and mood < calm:","            if not hungry_lately and mood < calm and not (R['strict'] and angry):")
    sub("            hungry_lately = False\n            bought","            hungry_lately = angry = False\n            bought")
    # founding and claiming
    sub("                    strong, mood = strong + 1,","                    good = not (world[1] or world[2]) or fixes() >= sum(world[:4])\n                    cols.append([log['stops'], 3 if good else 2, 0]); log['after'] += part_t is not None\n                    strong, mood = strong + 1,")
    sub("            # Load: enough to reach","""            if R['need']:
                gain = 0
                for c in cols:
                    if c[2]: continue
                    ready = log['stops'] - c[0] >= 2
                    soon = sum(x[1] for x in cols if not x[2] and log['stops'] - x[0] >= 2)
                    if ready or new or need + 1 - gain - soon >= 4:
                        c[2] = 1; gain += c[1] if ready else c[1] - 1
                        if not ready: log['hurried'] += 1; mood -= zone > 0; angry = angry or zone > 0
                need = min(5, max(-2, need + 1 - gain))
            # Load: enough to reach""")
    sub("            posts = sum(built[k] for k in (\"farm\", \"reactor\", \"workshop\", \"lab\"))","            posts = sum(built[k] for k in (\"farm\", \"reactor\", \"workshop\", \"lab\"))\n            sealed = max(0, min(sealed, posts - crews)); posts -= sealed")
    sub("        if mood <= 0 or crews <= 0:\n            log[\"lost\"] = 1\n            break","""        angry = angry or mood < prev; log['turns'] += 1; log['unrest'] += mood <= 3
        if crews <= 0 or mood <= 0 and R['answer'] == 'old': log['lost'] = 1; break
        if mood <= 0:
            if due is None and crews > 3:
                talks += 1; log['talks'] += 1; log['again'] += talks == 2
                if R['answer'] == 'promise' and not promise: promise, mood = 1, 4
                else: due = log['stops'] + (1 if t in stops else 2)
            mood = max(1, mood)
        prev = mood""")
    sub('                if grow >= n("New crew") - (n("Grow") if focus == "grow" else 0):','                if grow >= (n("New crew") // R["births"] if part_t and crews < 8 else n("New crew")) - (n("Grow") if focus == "grow" and not (R["births"] > 1 and part_t and crews < 8) else 0):')
    sub('                if new and r.random() < .35:','                if new and r.random() < (.35 if not (R["load"] and part_t) else 0):')
    if more: more(sub)
    m=types.ModuleType('eco'); m.__file__=str(FILE); m.RULES={**RULES,**rules}; sys.path.insert(0,str(FILE.parent)); exec(compile(t,str(FILE),'exec'),m.__dict__)
    return m
COLS=('lost','talks','parted','again','unrest%','hungry','kids','strong','later','crews','small')
def job(a):
    style,rules,first,games=a; m=patched(rules); n=make(m); L=[m.play(style,first+i,n) for i in range(games)]
    for x in L: x['kids']=min(24,x['kids'])
    f=lambda k:sum(x[k] for x in L)/games
    return [100*f('lost'),100*sum(x['talks']>0 for x in L)/games,100*sum(x['parted']>0 for x in L)/games,100*f('again'),
            100*sum(x['unrest'] for x in L)/sum(x['turns'] for x in L),f('hungry'),f('kids'),f('strong'),f('after'),f('crews'),f('small')]
def make(m): return m.Numbers(m.read_tables(),{}) if NUM==2 else m.Numbers({})
NUM=2
if __name__=='__main__':
    first=int(sys.argv[1])*5000; games=200
    runs=[('no need, old rule',dict(need=0,answer='old')),('need, old rule',dict(answer='old')),('need, half leave',{}),('need, promise first',dict(answer='promise')),
          ('half at stop 4',dict(force=4)),('half at 4, 5 stay',dict(force=4,floor=5)),('half at 4, not sealed',dict(force=4,sealed=0)),
          ('half at 4, keep stores',dict(force=4,stores=3)),('half at 4, trust 4 after',dict(force=4,after=4)),
          ('half at 4, homes go too',dict(force=4,homes=1)),('half at stop 8',dict(force=8)),('half at 8, not sealed',dict(force=8,sealed=0)),
          ('half at 8, homes go too',dict(force=8,homes=1))]
    styles=['Steady','Settler','Builder','Scholar','Turtle','Newcomer']
    with ProcessPoolExecutor() as ex: got=list(ex.map(job,[(s,r,first,games) for _,r in runs for s in styles]))
    print(' '*37+''.join('%9s'%c for c in COLS))
    for i,(name,_) in enumerate(runs):
        rows=got[i*6:i*6+6]
        for who,rr in(('planners',rows[:5]),('newcomer',rows[5:])): print('%-26s %-9s '%(name,who)+''.join('%9.1f'%(sum(c)/len(c)) for c in zip(*rr)))
