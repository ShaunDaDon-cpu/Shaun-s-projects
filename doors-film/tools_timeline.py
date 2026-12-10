import json, wave, re, sys, numpy as np
from faster_whisper import WhisperModel
VODIR=sys.argv[1] if len(sys.argv)>1 else "audio/vo"
lines=[l.strip() for l in open("lines.txt") if l.strip()]
# (gap before line, extra hold after line)
pad={1:(0.25,0.1),3:(0.05,0.5),4:(0.05,0.2),5:(0.05,0.2),8:(0.1,0.2),11:(0.05,0.4),15:(0.05,0.3),17:(0.05,0.3),20:(0.05,0.5),21:(0.05,0.1),22:(0.05,0.3),23:(0.05,0.2),24:(0.05,0.3),25:(0.05,0.3),26:(0.1,0.2),27:(0.05,0.3),28:(0.05,0.6),29:(0.1,0.2),30:(0.05,0.4),31:(0.2,1.2)}
m=WhisperModel("small",device="cpu",compute_type="int8")
t=0.0; out=[]
for i,l in enumerate(lines,1):
    w=wave.open(f"{VODIR}/{i:02d}.wav"); sr=w.getframerate(); a=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
    dur=len(a)/sr
    a16=np.interp(np.arange(0,len(a),sr/16000),np.arange(len(a)),a).astype(np.float32)
    segs,_=m.transcribe(a16,language="en",word_timestamps=True,initial_prompt=l)
    ww=[x for s in segs for x in s.words]
    m2=[]
    for x in ww:
        if (x.word.startswith('-') or x.word.startswith('.') or x.word.startswith(':')) and m2: m2[-1].end=x.end
        else: m2.append(x)
    ww=m2
    mine=l.split()
    pre,post=pad.get(i,(0.05,0.05))
    start=t+pre
    if len(ww)==len(mine):
        words=[(mw,start+x.start,start+x.end) for mw,x in zip(mine,ww)]
    elif len(ww)>0:
        import difflib
        nz=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
        sm=difflib.SequenceMatcher(None,[nz(m) for m in mine],[nz(x.word) for x in ww])
        mp={}
        for a,b,n in sm.get_matching_blocks():
            for k in range(n): mp[a+k]=ww[b+k]
        print("aligned",i,len(mp),"/",len(mine),file=sys.stderr)
        words=[]
        for k,mw in enumerate(mine):
            if k in mp: words.append((mw,start+mp[k].start,start+mp[k].end))
            else:
                pv=words[-1][2] if words else start+0.05
                nx=next((start+mp[j].start for j in range(k+1,len(mine)) if j in mp),start+dur-0.1)
                words.append((mw,pv,max(pv+0.05,(pv+nx)/2)))
    else:
        print("mismatch",i,[x.word for x in ww],file=sys.stderr)
        # proportional by characters over voiced span
        tot=sum(len(x)+1 for x in mine); c=0; words=[]
        for mw in mine:
            s0=start+0.05+(dur-0.3)*c/tot; c+=len(mw)+1; words.append((mw,s0,start+0.05+(dur-0.3)*c/tot))
    out.append(dict(i=i,text=l,shotStart=t,voStart=start,voDur=dur,shotEnd=start+dur+post,words=words))
    t=start+dur+post
import os
cj=os.path.join(VODIR,"cats.json")
if os.path.exists(cj):
    CJ=json.load(open(cj)); L4=out[3]; L4["cats"]=[L4["voStart"]+x for x in CJ["cats"]]
    if "words" in CJ and len(CJ["words"])==len(L4["words"]): L4["words"]=[(w[0],L4["voStart"]+max(0.02,a),L4["voStart"]+max(0.1,b)) for w,(a,b) in zip(L4["words"],CJ["words"])]
json.dump(dict(total=t,lines=out),open("timeline.json","w"),indent=1)
print("total",t)
