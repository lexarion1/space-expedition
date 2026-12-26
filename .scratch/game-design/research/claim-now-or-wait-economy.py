"""PROTOTYPE for ticket 10, part 2: the same choice with the real prices, hunger, trust and mutiny.

    python3 -I claim-now-or-wait-economy.py 0        about 15 seconds. The number moves the dice

It builds on missions-rough-check.py. New here: the "Homemaker", a player taught to play for Earth. It looks for worlds with
the two traits Earth needs, keeps few crews aboard, and sends containers home. Table 1 plays each campaign twice, the same
up to one new colony: claimed at once, or left to wait. Table 2 asks the other questions of the ticket.
Guessed: a hurried colony recovers in 2 of 3 cases, as often as a Settler can answer calls.
"""
import importlib.util, random, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sp=importlib.util.spec_from_file_location('mis',Path(__file__).with_name('missions-rough-check.py')); mis=importlib.util.module_from_spec(sp); sp.loader.exec_module(mis)
mut=mis.mut
PEOPLE=dict(Homemaker=dict(labs=1,flaws=3,keep=6,sats=1,shield=0,leak=5,spare=1,win=0,first=0,focus='grow'))
for k,ch in dict(HomeGood=dict(flaws=1),HomeOk=dict(flaws=2),HomeKeep8=dict(keep=8),HomeRest=dict(focus='rest'),HomeBuild=dict(focus='build'),HomeResearch=dict(focus='research')).items(): PEOPLE[k]={**PEOPLE['Homemaker'],**ch}
def more(sub):
    mis.missions(sub)
    sub("ready = log['stops'] - c[0] >= 2","ready = log['stops'] - c[0] >= R['ready']")
    sub("soon = sum(x[1] for x in cols if not x[2] and log['stops'] - x[0] >= 2)","soon = sum(x[1] for x in cols if not x[2] and log['stops'] - x[0] >= R['ready'])\n                    fresh = c is cols[-1] and c[0] == log['stops'] and len(c) == 3\n                    if fresh: log['nth'] = log.get('nth', 0) + 1\n                    pick = R['force_claim'] if fresh and log['nth'] == R['at'] else None\n                    if pick is not None: log['seen'] = (log['stops'], need, bool(soon or len([x for x in cols if not x[2]]) > 1))")
    sub("if ready or new or need + 1 - gain - soon - bool(R['missions'] and R['send'] and empty) >= R['hurry']:","if pick == 1 or pick is None and (ready or len(c) == 3 and (new or need + 1 - gain - soon - bool(R['missions'] and R['send'] and empty) >= R['hurry'])):")
    sub("c[2] = 1; gain += c[1] if ready else c[1] - 1","c[2] = 1; gain += c[1] if ready else c[1] - R['less']\n                        if not ready and R['back'] and dice.random() < .67: cols.append([log['stops'], 1, 0, 'rest'])")
    sub("    R = RULES; need,","    dice = random.Random(f'back{seed}'); R = RULES; need,")
    sub("soon_ = sum(x[1] for x in cols if not x[2] and log['stops'] - x[0] >= 2)","soon_ = sum(x[1] for x in cols if not x[2] and log['stops'] - x[0] >= R['ready'])")
    sub("for c in cols:\n                    if c[2]: continue","for c in list(cols):\n                    if c[2]: continue")
    sub("- (mood <= n(\"Unrest\")) -","- (mood <= n(\"Unrest\") and not R['soft']) -")
    sub("total += p * (sum(w) + (6","total += p * (sum(w) + (2 if style.startswith('Home') and can_settle(w) and not (w[1] or w[2]) else 0) + (6")
BASE={**mis.BASE,'names':3,'ready':2,'less':1,'back':0,'force_claim':None,'at':0,'soft':0}
def run(a):
    style,rules,first,games=a; m=mut.patched({**BASE,**rules},more); m.STYLES.update(PEOPLE); n=mut.make(m)
    return [m.play(style,first+i,n) for i in range(games)]
def pair(a):
    style,rules,at,first,games=a; A=run((style,{**rules,'at':at,'force_claim':1},first,games)); B=run((style,{**rules,'at':at,'force_claim':0},first,games))
    return [(x['seen'],y['kids']-x['kids'],x['strong']-y['strong'],x['crews']-y['crews'],x['mood']-y['mood'],x['hungry']-y['hungry']) for x,y in zip(A,B) if 'seen' in x and x['seen']==y.get('seen')]
def avg(v): v=list(v); return sum(v)/len(v) if v else float('nan')
def se(v): v=list(v); m=avg(v); return (sum((x-m)**2 for x in v)/len(v)/len(v))**.5 if v else float('nan')
if __name__=='__main__':
    first=int(sys.argv[1])*20000; R=[('as it is',{}),('the step comes back',dict(back=1)),('comes back, ready after 3',dict(back=1,ready=3))]
    parts=8; g=250
    jobs=[(n,('Homemaker',k,at,first+j*g,g)) for n,k in R for at in (1,2,3,4) for j in range(parts)]
    with ProcessPoolExecutor() as ex:
        got=list(ex.map(pair,[j for _,j in jobs])); D={}
        for (n,_),r in zip(jobs,got): D.setdefault(n,[]).extend(r)
        print('1. Children that claiming at once saves, compared with waiting (Homemaker, the same campaign twice)\n')
        print('%-28s%16s'%('Earth stands at','all')+''.join('%16s'%x for x in ('1, short','2, hungry','3, starving','4, famine','5, Earth takes')))
        for n,_ in R:
            r=D[n]; row=[r]+[[x for x in r if x[0][1]==k] for k in (1,2,3,4,5)]
            print('%-28s'%n+''.join('%16s'%('%+.1f ±%.1f (%d%%)'%(avg(x[1] for x in q),2*se(x[1] for x in q),100*len(q)/len(r)) if len(q)>20 else '-') for q in row))
        print('\n   by part of the chapter: stops 1-4, 5-8, 9-12')
        for n,_ in R: print('%-28s'%n+''.join('%16s'%('%+.1f ±%.1f (%d%%)'%(avg(x[1] for x in q),2*se(x[1] for x in q),100*len(q)/len(D[n])) if len(q)>20 else '-') for q in ([x for x in D[n] if (x[0][0]-1)//4==z] for z in range(3))))
        COL=('lost','kids','strong','hurried','sent','hungry%','unrest%','talks%','crews')
        T=[('Settler, as before','Settler',{}),('Homemaker','Homemaker',{}),('  sends nothing','Homemaker',dict(send=0)),('  never hurries','Homemaker',dict(hurry=99)),('  hurries early','Homemaker',dict(hurry=2)),
           ('  only worlds with 1 flaw','HomeGood',{}),('  up to 2 flaws','HomeOk',{}),('  keeps 8 crews','HomeKeep8',{}),('  unrest stops nothing','Homemaker',dict(soft=1)),
           ('  always Rest','HomeRest',{}),('  always Build','HomeBuild',{}),('  always Research','HomeResearch',{}),('Newcomer','Newcomer',{}),('  unrest stops nothing','Newcomer',dict(soft=1)),
           ('Homemaker, step comes back','Homemaker',dict(back=1)),('  never hurries','Homemaker',dict(back=1,hurry=99)),('  hurries early','Homemaker',dict(back=1,hurry=2)),
           ('Homemaker, back + ready 3','Homemaker',dict(back=1,ready=3)),('  never hurries','Homemaker',dict(back=1,ready=3,hurry=99)),('  hurries early','Homemaker',dict(back=1,ready=3,hurry=2)),('  sends nothing','Homemaker',dict(back=1,ready=3,send=0)),('  sends nothing, never hurries','Homemaker',dict(back=1,ready=3,send=0,hurry=99)),
           ('Newcomer, back + ready 3','Newcomer',dict(back=1,ready=3)),('Planners, as it is','P',{}),('Planners, back + ready 3','P',dict(back=1,ready=3))]
        print('\n2. Whole campaigns\n\n'+' '*28+''.join('%9s'%c for c in COL))
        J=[(i,s) for i,(_,s0,_) in enumerate(T) for s in (('Steady','Settler','Builder','Scholar','Turtle') if s0=='P' else (s0,))]
        res=list(ex.map(run,[(s,T[i][2],first,500 if T[i][1]!='P' else 200) for i,s in J])); A={}
        for (i,_),L in zip(J,res): A.setdefault(i,[]).extend(L)
        for i,(name,_,_) in enumerate(T):
            L=A[i]; print('%-28s'%name+''.join('%9.1f'%v for v in (100*avg(x['lost'] for x in L),avg(min(24,x['kids']) for x in L),avg(x['strong'] for x in L),avg(x['hurried'] for x in L),avg(x['sent'] for x in L),
                100*avg(x['hungry']>0 for x in L),100*sum(x['unrest'] for x in L)/sum(x['turns'] for x in L),100*avg(x['talks']>0 for x in L),avg(x['crews'] for x in L))))
