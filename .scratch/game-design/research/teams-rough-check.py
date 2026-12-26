"""Rough check of the teams (design/teams.md), made while ticket 04 was resolved on 2026-12-26.

    python3 -I teams-rough-check.py 1        a few seconds. The number is the dice

Not a real simulation. It uses the need as in design/the-need.md. Guessed here: chances of a flaw, one birth per flight,
one flaw fixed at stops 4, 7 and 10, 7 crews kept aboard, one call per strong colony 1 to 3 stops later, each kind of
trouble equally likely. Left out: trust, hunger, crises, what the ship could have built, and the ruins.

who:  none = no teams. medics, builders, calls = only that use. all = every trip that is possible.
word: finish = always "finish it". home = always "come home". care = finish, but come home if the officer has a mark.
Columns: children lost, strong, struggling and dead colonies, people saved by medics (crews), calls answered by a team,
trips, trips in trouble, officers hurt, officers dead, crew-flights away, flights without builders, loads of food.
"""
import random, sys
CH=(.5,.4,.25); GAMES=1500; KEEP=7
LOSS={3:1,4:2,5:3}
WORK=dict(medics=1,builders=2,envoys=1)
def play(r,who,word,P):
    o=dict.fromkeys('kids strong weak dead saved calls trips trouble hurt lost away nobuild food'.split(),0)
    need,crews,cols,fixes=1,10,[],[]; order=r.sample(range(4),4)
    off={k:dict(back=0,mark=0,dead=False) for k in WORK}; home=[]          # home: stops at which a crew returns
    use=lambda k:who=='all' or who==k
    def free(k,s): return not off[k]['dead'] and off[k]['back']<=s
    def send(k,s,flaws,behind,old):
        nonlocal crews
        a=off[k]; t=min(WORK[k]+behind,12-s); crews-=1; home.append(s+t); a['back']=s+t
        o['trips']+=1; o['away']+=t; o['food']+=t
        if k=='builders': o['nobuild']+=t
        danger=min(2,(flaws>=P['flaws'])+old)
        if r.random()<(0,P['risky'],P['danger'])[danger]:
            o['trouble']+=1
            if word=='home' or word=='care' and a['mark']: return False
            if a['mark']: a['dead']=True; o['lost']+=1
            else: a['mark']=1; a['back']+=2; o['hurt']+=1
        return True
    for s in range(12):
        o['kids']+=LOSS.get(need,0); need=max(-2,need)
        crews+=home.count(s)
        if need>=5:
            c=next((c for c in cols if not c['done']),None)
            if c: need-=claim(c,False)
        if s in(3,6,9): fixes.append(order[len(fixes)])
        if s and crews+sum(h>s for h in home)<12: crews+=1
        for c in cols:                                                      # calls
            if c['call']==s and c['state']>0:
                k=c['kind']
                if (who in('all','calls')) and free(k,s) and crews>KEEP and s-c['at']<=3:
                    if send(k,s,c['n'],s-c['at'],not P['chain']): o['calls']+=1; c['state']=2
        ws=[[i for i in range(5) if r.random()<CH[s//4] and i not in fixes] for _ in range(2)]
        w=min(ws,key=lambda b:len(b)+.5*(1 in b or 2 in b)); n=len(w); spare=crews-KEEP
        med=n>0 and use('medics') and free('medics',s)
        if n<3 and (spare>=n+2 or med and spare>=n+2):                       # with medics: n+1 stay, 1 crew goes along
            c=dict(at=s,n=n,state=2,big=not(1 in w or 2 in w),done=False,ready=s+2,call=s+r.randint(1,3),kind=r.choice(list(WORK)))
            cols.append(c)
            if med:
                if send('medics',s,n,0,False): crews-=n+1; o['saved']+=1
                else: crews-=n+1; c['state']=1
            else: crews-=n+2
            if use('builders') and free('builders',s) and crews>KEEP-P['dig'] and send('builders',s,n,0,False): c['ready']=s+1
        gain=0
        for c in cols:
            if c['done'] or not c['state']: continue
            rdy=s>=c['ready']; soon=sum(3 if x['big'] else 2 for x in cols if not x['done'] and s>=x['ready'])
            if rdy or need+1-gain-soon>=4: gain+=claim(c,rdy)
        need=min(5,max(-2,need+1-gain))
    for c in cols: o[('dead','weak','strong')[c['state']]]+=1
    return o
def claim(c,ready):
    full=(3 if c['big'] else 2) if c['state']==2 else 1; c['done']=True
    if ready: return full
    c['state']-=1; return max(1,full-1)
def row(name,who,word,P,seed):
    r=random.Random(seed); t={}
    for _ in range(GAMES):
        for k,v in play(r,who,word,P).items(): t[k]=t.get(k,0)+v/GAMES
    print('%-22s'%name+''.join('%8.1f'%v for v in t.values()))
if __name__=='__main__':
    seed=int(sys.argv[1]); P=dict(risky=1/3,danger=2/3,flaws=1,chain=False,dig=0); WORK['medics']=2   # as in the design
    print(' '*22+''.join('%8s'%k for k in 'kids strong weak dead saved calls trips trouble hurt lost away nobuild food'.split()))
    for who in('none','medics','builders','calls','all'): row(who+', care',who,'care',P,seed)
    for word in('finish','home'): row('all, '+word,'all',word,P,seed)
    row('all, care, chain','all','care',{**P,'chain':True},seed)
    print('Tried and dropped'); Q={**P,'risky':.25,'danger':.5}
    row('1 in 4, 1 in 2','all','finish',Q,seed); row('2 flaws or more','all','finish',{**P,'flaws':2},seed)
    WORK['medics']=1; row('medics 1 flight','medics','care',P,seed); row('all, medics 1 flight','all','care',P,seed)
    WORK.update(medics=2,builders=1); row('builders 1 flight','builders','care',P,seed)
