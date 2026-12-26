"""Rough check of the need at home (design/the-need.md), made while ticket 03 was resolved on 2026-12-26.

    python3 -I need-rough-check.py 1        about 1 second. The number is the dice

Not the real simulation: that is ticket 10. Guessed here, not read from the design: chances of a flaw, one birth per
flight, one flaw fixed at stops 4, 7 and 10, crews kept aboard. Left out: trust, hunger, calls, letters, the delay.

Plans: hurry claims everything at once. wait claims only what is ready. picky waits too, but settles only where the
colony is strong. mixed and mixed4 are picky, and hurry if Earth would stand at step 3 or 4 otherwise.
Columns: children lost, colonies by their last state, deliveries hurried and ready, taken by Earth, last step.
"""
import random, sys
CH=(.5,.4,.25); GAMES=800
def play(pol, r, P):
    need=P['start']; crews=10; kids=24; cols=[]; fixes=[]; order=r.sample(range(4),4)
    out=dict(kids=0,strong=0,weak=0,dead=0,took=0,top=need,deliv=0,hur=0,rdy=0,steps=[])
    pend=[]
    sought=P['sought']
    for s in range(12):
        z=s//4
        # arriving: count losses, Earth takes
        out['steps'].append(need); out['top']=max(out['top'],need)
        out['kids']+=P['loss'].get(need,0)
        if need>=5:
            c=next((c for c in cols if not c['done']),None)
            if c: deliver(c,s,out,P,True); need=max(-P['store'],need-c['d']); out['took']+=1
        if s in (3,6,9): fixes.append(order[len(fixes)])
        crews=min(12,crews+1) if s else crews
        worlds=[]
        for _ in range(2):
            w=[r.random()<CH[z] for _ in range(5)]
            bad=[i for i in range(5) if w[i] and i not in fixes]
            worlds.append(bad)
        w=min(worlds,key=lambda b:(sum(i in sought for i in b)>0)*.5+len(b))
        n=len(w); spare=crews-P['keep']
        big=not any(i in sought for i in w)
        new=None
        if n+2<=spare: leave,state=n+2,2
        elif n+1<=spare and pol not in('picky','mixed','mixed4'): leave,state=n+1,1
        else: leave=0
        if leave and not (n>=P['maxflaws']):
            crews-=leave; new=dict(at=s,state=state,big=big and state==2,done=False); cols.append(new)
        # claims
        gain=0
        for c in cols:
            if c['done']: continue
            ready=s-c['at']>=P['ready']
            # what need would become if nothing is claimed until it is ready
            comes=sum((3 if o['big'] else o['state']) for o in cols if not o['done'] and s-o['at']>=P['ready'])
            if ready: go=True
            elif pol=='hurry': go=True
            elif pol in('wait','picky'): go=False
            else: # situation: hurry if Earth would stand at LINE or worse after this flight
                go= need+1-gain-comes>=(4 if pol=='mixed4' else 3)
            if go and not (ready and need-gain<=-P['store']):
                deliver(c,s,out,P,not ready); gain+=c['d']
        need=min(5,max(-P['store'],need+1-gain))
    out['strong']=sum(c['state']==2 for c in cols); out['weak']=sum(c['state']==1 for c in cols)
    out['dead']=sum(c['state']==0 for c in cols); out['end']=need
    return out
def deliver(c,s,out,P,hurried):
    full=3 if c['big'] else c['state']
    c['d']=max(1,full-1) if hurried else full
    if hurried: c['state']-=1; out['hur']+=1
    else: out['rdy']+=1
    c['done']=True
def table(P,seed):
    print('%-10s %6s %6s %6s %6s %6s %6s %6s %6s'%('plan','kids','strong','weak','dead','hurry','ready','took','end'))
    for pol in('hurry','wait','picky','mixed','mixed4'):
        r=random.Random(seed); t={}
        for _ in range(GAMES):
            o=play(pol,r,P)
            for k,v in o.items():
                if k!='steps': t[k]=t.get(k,0)+v/GAMES
        print('%-10s %6.1f %6.1f %6.1f %6.1f %6.1f %6.1f %6.2f %6.1f'%(pol,t['kids'],t['strong'],t['weak'],t['dead'],t['hur'],t['rdy'],t['took'],t['end']))
base=dict(start=1,store=2,ready=2,keep=7,maxflaws=3,line=3,loss={3:1,4:2,5:3},sought=(1,2))
for name,ch in [('ready 2, start 1',{}),('ready 2, start 0',dict(start=0)),('ready 1, start 1',dict(ready=1)),('ready 3, start 1',dict(ready=3)),('ready 2, start 1, losses 1 1 2',dict(loss={3:1,4:1,5:2})),('ready 2, start 1, keep 6',dict(keep=6))]:
    print('\n==',name); table({**base,**ch},int(sys.argv[1]))
