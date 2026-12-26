"""PROTOTYPE for ticket 10: is "claim now or wait?" hard, with the need at home (design/the-need.md)?

    python3 -I claim-now-or-wait.py          all tables, about 5 seconds. No dice: every number is worked out exactly

A perfect player plays the 12 stops of Chapter 1. It knows the chances, but not the next worlds, and always takes the answer
that costs least. Only children and colonies count. A hurried colony costs PAIN: how many children the player would give for it.
Nobody can say how much that is, so every table shows several. PAIN 0 is a player who looks only at the children.

Guessed: a stop offers a strong colony that you can spare people for with chance FOUND, by zone; one in GOOD of them has
what Earth looks for; a filled container can go home at a stop with chance SEND, and costs SEND_PAIN. The first two come
from the Settler in economy.py (4.4 strong colonies). Left out: hunger, struggling colonies, builders, the delay.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
BASE=dict(start=1,store=2,ready=2,loss=(0,0,0,1,2,3),less=1,found=(.35,.35,.45),good=(.35,.45,.6),send=.3,send_pain=.75,pain=2,after=2,grow=(1,)*12,take=1,back=0)
#  back: a hurried colony sends the step it lost later, once it has recovered.  less: steps a hurried delivery loses.  after: flights after stop 12 that still count, with nothing new.  grow: steps added by each flight
STOPS=12
class Game:
    def __init__(g,**kw):
        g.p={**BASE,**kw}; p=g.p; top=5
        @lru_cache(None)
        def end(need,ready,young):
            """After the last stop: the need runs on, and what is waiting becomes ready and is sent when it helps."""
            total=0
            for k in range(p['after']):
                off=0
                r=list(ready)+([y for y in young[:1] if y] if k==0 else [y for y in young[1:2] if y])
                while r and need+1-off>0: off+=r.pop(0)
                ready,need=tuple(r),max(-p['store'],min(top,need+1-off)); total+=p['loss'][max(0,need)]
            return total
        g.end=end
        @lru_cache(None)
        def arrive(s,need,young,ready):
            """Expected cost from the arrival at stop s on. young: colonies by age (0 = left at the last stop), 0 if none."""
            if s==STOPS: return end(need,ready,young)
            cost=p['loss'][max(0,need)] if s else 0
            if need>=top and p['take']:
                old=list(ready); y=list(young)
                if old: size=old.pop(); need-=max(1,size-p['less']); cost+=p['pain']; ready=tuple(old)
                else:
                    for i in range(len(y)-1,-1,-1):
                        if y[i]: need-=max(1,y[i]-p['less']); y[i]=0; cost+=p['pain']; break
                young=tuple(y)
            z=s//4; f,b=p['found'][z],p['good'][z]; q=p['send'] if s else 0
            return cost+sum(c*d*g.best(s,need,young,ready,new,can)[0] for new,c in ((0,1-f),(2,f*(1-b)),(3,f*b)) for can,d in ((0,1-q),(1,q)) if c*d)
        g.arrive=arrive
        @lru_cache(None)
        def best(s,need,young,ready,new,can):
            """The best plan at this stop: (cost, cost if the new colony is claimed now, cost if it waits)."""
            now=wait=9e9
            for claim_new in ((0,1) if new else (0,)):
                olds=[i for i,y in enumerate(young) if y>1]
                for mask in range(1<<len(olds)):          # hurry colonies that are not ready yet
                    y=list(young); off=0; cost=0
                    if claim_new: off+=max(1,new-p['less']); cost+=p['pain']
                    for b,i in enumerate(olds):
                        if mask>>b&1: off+=max(1,y[i]-p['less']); y[i]=p['back']; cost+=p['pain']
                    for sent in range(can+1):
                        for n2 in range(ready.count(2)+1):
                            for n3 in range(ready.count(3)+1):
                              for n1 in range(ready.count(1)+1):
                                o=off+sent+n1+2*n2+3*n3
                                left=[1]*(ready.count(1)-n1)+[2]*(ready.count(2)-n2)+[3]*(ready.count(3)-n3)
                                nxt=max(-p['store'],min(top,need+p['grow'][s]-o))
                                yy=((p['back'] if claim_new else new),)+tuple(y)
                                if yy[-1]: left.append(yy[-1])       # it will be ready at the next stop
                                yy=yy[:-1]
                                c=cost+sent*p['send_pain']+arrive(s+1,nxt,yy,tuple(sorted(left)[-3:]))
                                if claim_new: now=min(now,c)
                                else: wait=min(wait,c)
            return min(now,wait),now,wait
        g.best=best
        g.first=(0,)*(p['ready']-1)
    def walk(g):
        """Every choice a perfect player meets, with how often: (stop, need, size, something is coming, can send) -> [weight, now, wait]"""
        p=g.p; at={(p['start'],g.first,()):1.}; seen={}; kids=0; hur=0
        for s in range(STOPS):
            nxt={}
            for (need,young,ready),w in at.items():
                if s: kids+=w*p['loss'][max(0,need)]
                if need>=5 and p['take']:
                    old=list(ready); y=list(young)
                    if old: need-=max(1,old.pop()-p['less']); hur+=w; ready=tuple(old)
                    else:
                        for i in range(len(y)-1,-1,-1):
                            if y[i]: need-=max(1,y[i]-p['less']); y[i]=0; hur+=w; break
                    young=tuple(y)
                z=s//4; f,b=p['found'][z],p['good'][z]; q=p['send'] if s else 0
                for new,c in ((0,1-f),(2,f*(1-b)),(3,f*b)):
                    for can,d in ((0,1-q),(1,q)):
                        if c*d==0: continue
                        ww=w*c*d; cost,now,wait=g.best(s,need,young,ready,new,can)
                        if new:
                            k=(s,need,new,bool(any(young) or ready),can); e=seen.setdefault(k,[0,0,0]); e[0]+=ww; e[1]+=ww*now; e[2]+=ww*wait
                        plan=g.plan(s,need,young,ready,new,can,cost); hur+=ww*plan[2]
                        key=plan[:2]; st=(key[0],)+key[1]; nxt[st]=nxt.get(st,0)+ww
            at=nxt
        return seen,kids,hur
    def plan(g,s,need,young,ready,new,can,cost):
        p=g.p; olds=[i for i,y in enumerate(young) if y>1]
        for claim_new in ((0,1) if new else (0,)):
            for mask in range(1<<len(olds)):
                y=list(young); off=0; c0=0; h=0
                if claim_new: off+=max(1,new-p['less']); c0+=p['pain']; h+=1
                for b,i in enumerate(olds):
                    if mask>>b&1: off+=max(1,y[i]-p['less']); y[i]=p['back']; c0+=p['pain']; h+=1
                for sent in range(can+1):
                    for n2 in range(ready.count(2)+1):
                        for n3 in range(ready.count(3)+1):
                          for n1 in range(ready.count(1)+1):
                            o=off+sent+n1+2*n2+3*n3; left=[1]*(ready.count(1)-n1)+[2]*(ready.count(2)-n2)+[3]*(ready.count(3)-n3)
                            nx=max(-p['store'],min(5,need+p['grow'][s]-o)); yy=((p['back'] if claim_new else new),)+tuple(y)
                            if yy[-1]: left.append(yy[-1])
                            yy=yy[:-1]; t=tuple(sorted(left)[-3:])
                            if abs(c0+sent*p['send_pain']+g.arrive(s+1,nx,yy,t)-cost)<1e-9: return nx,(yy,t),h
def job(a):
    name,kw=a; g=Game(**kw); seen,kids,hur=g.walk(); return name,kw,seen,kids,hur
def summary(seen,pain):
    """Shares of all choices: claim now is right, it is close (within half a child), children that claiming now saves"""
    W=sum(e[0] for e in seen.values()); right=close=0
    for e in seen.values():
        d=(e[2]-e[1])/e[0]; right+=e[0]*(d>0); close+=e[0]*(abs(d)<=.5)
    return 100*right/W,100*close/W
if __name__=='__main__':
    pains=(0,1,2,3,4); new=dict(back=1,ready=3); slow,fast=(1,1,0)*4,(1,1,2)*4
    V=[('the rules as they are',{}),('  slower: 1 flight in 3 adds none',dict(grow=slow)),('  faster: 1 flight in 3 adds two',dict(grow=fast)),('  starts at step 0',dict(start=0)),('  starts at step 2',dict(start=2)),
       ('  milder: 1, 1, 2 children lost',dict(loss=(0,0,0,1,1,2))),('  harsher: 1, 3, 5 children lost',dict(loss=(0,0,0,1,3,5))),('  no containers sent home',dict(send=0)),
       ('ready after 1 stop',dict(ready=1)),('ready after 3 stops',dict(ready=3)),('a hurry loses no step',dict(less=0)),('the lost step comes back',dict(back=1)),
       ('comes back, ready after 3',new),('  slower',dict(new,grow=slow)),('  faster',dict(new,grow=fast)),('  more colonies found',dict(new,found=(.5,.5,.6))),('  fewer colonies found',dict(new,found=(.2,.25,.3))),
       ('  no containers sent home',dict(new,send=0)),('  nothing counts after stop 12',dict(new,after=0))]
    jobs=[((n,i,q),{**kw,'pain':q}) for i,(n,kw) in enumerate(V) for q in pains]
    with ProcessPoolExecutor() as ex: got={r[0][1:]:r for r in ex.map(job,jobs)}
    print('A perfect player finds a strong colony. A hurried colony hurts as much as this many children lost:\n')
    print('%-36s%-34s%-34s%s'%('','claiming at once is right','nearly the same','children lost'))
    print('%-36s'%''+''.join(''.join('%6d'%q for q in pains)+'    ' for _ in range(3)))
    for i,(n,_) in enumerate(V):
        s=[(summary(got[i,q][2],q),got[i,q][3]) for q in pains]
        print('%-36s'%n+''.join('%5.0f%%'%x[0][0] for x in s)+'    '+''.join('%5.0f%%'%x[0][1] for x in s)+'    '+''.join('%6.1f'%x[1] for x in s))
    for i,(n,_) in enumerate(V):
        if n not in ('the rules as they are','comes back, ready after 3'): continue
        print('\n%s: how often claiming at once is right, if a hurried colony hurts like 2 children (how often this is met)'%n)
        seen=got[i,2][2]; W=sum(e[0] for e in seen.values())
        print('%-24s'%'Earth stands at'+''.join('%14s'%x for x in ('stops 1-4','stops 5-8','stops 9-12')))
        for need in range(0,6):
            row=[]
            for z in range(3):
                c=[(e[0],e[2]>e[1]) for k,e in seen.items() if k[0]//4==z and k[1]==need]; w=sum(x[0] for x in c)
                row.append('%3.0f%% (%2.0f%%)'%(100*sum(a*b for a,b in c)/w,100*w/W) if w>.005*W else '-')
            print('%-24s'%need+''.join('%14s'%x for x in row))
