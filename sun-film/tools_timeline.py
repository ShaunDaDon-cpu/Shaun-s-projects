import json, wave, re, sys, numpy as np
from faster_whisper import WhisperModel
VODIR=sys.argv[1] if len(sys.argv)>1 else "audio/vo"
lines=[l.strip() for l in open("lines.txt") if l.strip()]
# (gap before line, extra hold after line)
pad={1:(0.3,0.15),8:(0.2,0.35),13:(0.3,0.6),14:(0.1,0.4),15:(0.1,0.2),18:(0.2,0.4),22:(0.2,0.3),23:(0.1,0.3),24:(0.2,0.2),26:(0.2,1.8)}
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
        if x.word.startswith('-') and m2: m2[-1].end=x.end
        else: m2.append(x)
    ww=m2
    mine=l.split()
    pre,post=pad.get(i,(0.12,0.1))
    start=t+pre
    if len(ww)==len(mine):
        words=[(mw,start+x.start,start+x.end) for mw,x in zip(mine,ww)]
    else:
        print("mismatch",i,[x.word for x in ww],file=sys.stderr)
        # proportional by characters over voiced span
        tot=sum(len(x)+1 for x in mine); c=0; words=[]
        for mw in mine:
            s0=start+0.05+(dur-0.3)*c/tot; c+=len(mw)+1; words.append((mw,s0,start+0.05+(dur-0.3)*c/tot))
    out.append(dict(i=i,text=l,shotStart=t,voStart=start,voDur=dur,shotEnd=start+dur+post,words=words))
    t=start+dur+post
json.dump(dict(total=t,lines=out),open("timeline.json","w"),indent=1)
print("total",t)
