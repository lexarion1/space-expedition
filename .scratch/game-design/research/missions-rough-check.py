"""Rough check of the missions from Earth (design/missions.md), made while ticket 08 was resolved on 2026-12-26.

    python3 -I missions-rough-check.py 0        a few seconds. The number moves the dice

It builds on mutiny-rough-check.py: the real prices of _tools/economy.py, the need at home and the mutiny. In memory it
takes out the old orders and Earth's trust, and puts in: missions paid in advance, debts, and containers that you fill
again and send home. Left out: ruins, the black hole, officers who get hurt. Guessed: a code needs 3 turns, players take
every mission they are offered, planners pick the easiest one.
"""
import importlib.util, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
spec=importlib.util.spec_from_file_location('mutiny',Path(__file__).with_name('mutiny-rough-check.py')); mut=importlib.util.module_from_spec(spec); spec.loader.exec_module(mut)
BASE=dict(missions=1,most=1,owe=2,send=1,price=12,limit='empty',kind='food',aim=1,names=1,once=0,hurry=4,easy=1,step=0)
#  most: missions open at once.  owe: with this many debts Earth pays nothing more, and nothing can be forced
#  send: fill a container and send it home, 1 step.  limit: empty (only a container that was opened) or none.  kind: what this need asks for.  aim: the grade a planner waits for
#  step: each container sent home costs this much more than the last
#  names: the highest grade of the mission that costs trust, 0 takes it out.  once: no mission comes twice in a campaign, not only in a zone
#  hurry: a planner hurries a colony if Earth would stand at this step.  easy: planners pick the easiest mission, not any
def missions(sub):
    sub("if ready or new or need + 1 - gain - soon >= 4:","if ready or new or need + 1 - gain - soon - bool(R['missions'] and R['send'] and empty) >= R['hurry']:")
    sub("    R = RULES; need,","    R = RULES; open_, debts, empty, mail, done_, box_n = [], 0, R.get('spare', 0), [], [], 0\n    log.update(taken=0, fin=0, extra=0, sent=0, paid=0, owed=0, gave=0)\n    R = RULES; need,")
    sub("            if can_settle(world):\n","            people = 0\n            if can_settle(world):\n")
    sub("            nice = {k: max(0, -job[k]) * (gap + s[\"spare\"] + ahead) + (0 if new else gap // 2) for k in must}\n",
        "            nice = {k: max(0, -job[k]) * (gap + s[\"spare\"] + ahead) + (0 if new else gap // 2) for k in must}\n"
        "            soon_ = sum(x[1] for x in cols if not x[2] and log['stops'] - x[0] >= 2)\n"
        "            want_send = R['missions'] and R['send'] and (empty or R['limit'] == 'none') and need + 1 - soon_ >= (3 if not new else 4)\n"
        "            if want_send and not new and R['kind'] in nice: nice[R['kind']] += R['price'] + R['step'] * log['sent']\n"
        "            survey = any(j[0] == 'survey' for j in open_)\n")
    sub("range(n(\"Loads at a stop\") + sum(world) * n(\"Loads for each flaw\")):","range(n(\"Loads at a stop\") + sum(world) * n(\"Loads for each flaw\") - survey):")
    sub("            # Buy until nothing is wanted or the next thing is too expensive.","""            if R['missions']:
                cost_ = R['price'] + R['step'] * log['sent']
                keep_ = nice.get(R['kind'], 0) - (cost_ if want_send and not new and R['kind'] in nice else 0)
                if want_send and have[R['kind']] - cost_ >= (0 if new else keep_ * .7) and (not new or r.random() < .6):
                    have[R['kind']] -= cost_; need = max(-2, need - 1); empty -= R['limit'] == 'empty'; log['sent'] += 1
                elif debts and have['materials'] >= box + (0 if new else 4) and (not new or r.random() < .4):
                    have['materials'] -= box; debts -= 1; log['paid'] += 1
                for j in list(open_):
                    k = j[0]; j[2] += 1; g = 0
                    if k == 'survey': j[1] += 1; g = j[1] - 1
                    elif k == 'chain': g = sats - j[1] - 1
                    elif k == 'heavy': g = max(j[1], (people >= 3) + (people >= 4) + (people >= 6) if world[4] else 0); j[1] = g
                    elif k == 'samples':
                        if not j[1] and crews > 6 and have['food'] >= 10: j[1] = min(3, unfixed(world) + 1); j.append(log['stops']); crews -= 1; have['food'] -= 10
                        elif j[1] and log['stops'] - j[3] == 2: crews += 1; g = j[1]
                    elif k == 'flag': g = min(3, strong)
                    elif k == 'list': g = min(R['names'], 3 if new else max(0, mood - 4))
                    g = min(3, g)
                    if g >= 1 and (g >= (1 if new else R['aim']) or j[2] >= 3 or k == 'samples'):
                        open_.remove(j); log['fin'] += 1; log['extra'] += g - 1
                        if k == 'list': mood -= g
                        mail += [t + 3] * (g - 1)
                if mood <= n('Unrest') and open_ and debts < R['owe'] and not new:   # give one up: the crew likes it
                    j = open_.pop(0); mood += 1; debts += 1; log['gave'] += 1
                    if j[0] == 'samples' and j[1]: crews += 1
                while len(open_) < R['most'] and debts < R['owe'] and log['stops'] < 12:
                    pool = [k for k in ('flag', 'chain', 'survey', 'samples', 'heavy', 'list') if (k, zone) not in done_ and not (k == 'list' and (zone == 0 or not R['names'])) and not (R['once'] and any(d[0] == k for d in done_))
                            and not (k in ('flag', 'list') and any(d[0] == k for d in done_)) and not any(j[0] == k for j in open_)]
                    if not pool: break
                    two = r.sample(pool, min(2, len(pool)))
                    k = two[0] if new or not R['easy'] else min(two, key=('list', 'chain', 'survey', 'samples', 'heavy', 'flag').index) if not strong else min(two, key=('flag', 'list', 'chain', 'survey', 'samples', 'heavy').index)
                    done_.append((k, zone)); open_.append([k, sats if k == 'chain' else 0, 0]); mail.append(t + 3); log['taken'] += 1
            # Buy until nothing is wanted or the next thing is too expensive.""")
    sub("        if not new and mood <= n(\"Unrest\") and cradle >=","        if R['missions']:\n            for x in [x for x in mail if x <= t]:\n                mail.remove(x); empty += 1; log['boxes'] += store(min(have, key=have.get), box)\n"
        "        if not R['missions'] and not new and mood <= n(\"Unrest\") and cradle >=")
    sub("        if t in order_turns and refused:","        if R['missions']: pass\n        elif t in order_turns and refused:")
    sub("        if t in order_turns and luck.random()","        if not R['missions'] and t in order_turns and luck.random()")
    sub("and cradle > n(\"Force one open\") + 1 and","and (debts < R['owe'] if R['missions'] else cradle > n(\"Force one open\") + 1) and")
    sub("            cradle -= n(\"Force one open\")\n","            if R['missions']: debts += 1; empty += 1\n            else: cradle -= n(\"Force one open\")\n")
    sub("    # Can this campaign field three","    log['owed'] = debts + len(open_)\n    # Can this campaign field three")
COLS=('lost','hungry%','forced','share%','taken','done','extra','sent','paid','owed','hurried','kids','unrest%','strong','talks%','crews')
def job(a):
    style,rules,first,games=a; m=mut.patched({**BASE,**rules},missions); n=mut.make(m); L=[m.play(style,first+i,n) for i in range(games)]
    f=lambda k:sum(x.get(k,0) for x in L)/games
    return [100*f('lost'),100*sum(x['hungry']>0 for x in L)/games,f('forced'),100*f('boxes')/(f('boxes')+f('harvest')),f('taken'),f('fin'),f('extra'),f('sent'),f('paid'),f('owed'),f('hurried'),
            sum(min(24,x['kids']) for x in L)/games,100*sum(x['unrest'] for x in L)/sum(x['turns'] for x in L),f('strong'),100*sum(x['talks']>0 for x in L)/games,f('crews')]
if __name__=='__main__':
    first=int(sys.argv[1])*5000; games=150
    runs=[('old orders, with the need',dict(missions=0)),('nothing sent, never hurry',dict(send=0,hurry=9)),('nothing sent, hurry',dict(send=0)),
          ('missions',{}),('  never hurry',dict(hurry=9)),('  hurry a step earlier',dict(hurry=3)),
          ('  each one costs 3 more',dict(step=3)),('  3 more, never hurry',dict(step=3,hurry=9)),('  3 more, hurry earlier',dict(step=3,hurry=3)),
          ('  3 more, wait for good',dict(step=3,aim=2)),('  3 more, wait for great',dict(step=3,aim=3)),('  3 more, 2 at once',dict(step=3,most=2)),
          ('  3 more, owe 1 at most',dict(step=3,owe=1)),('  3 more, medicine: energy',dict(step=3,kind='energy')),('  3 more, room: materials',dict(step=3,kind='materials'))]
    styles=['Steady','Settler','Builder','Scholar','Turtle','Newcomer']
    with ProcessPoolExecutor() as ex: got=list(ex.map(job,[(s,r,first,games) for _,r in runs for s in styles]))
    print(' '*38+''.join('%8s'%c for c in COLS))
    for i,(name,_) in enumerate(runs):
        rows=got[i*6:i*6+6]
        for who,rr in(('planners',rows[:5]),('settler',rows[1:2]),('newcomer',rows[5:])): print('%-29s %-8s'%(name,who)+''.join('%8.1f'%(sum(c)/len(c)) for c in zip(*rr)))
