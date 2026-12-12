# camera drift of the source clip, per frame, at 640x360. usage: track.py DIR  (DIR has src.webm)
import numpy as np, subprocess, sys
D=sys.argv[1]; W,H=640,360
p=subprocess.run(['ffmpeg','-v','error','-i',D+'/src.webm','-vf',f'fps=30,scale={W}:{H}','-pix_fmt','gray','-f','rawvideo','-'],stdout=subprocess.PIPE).stdout
f=np.frombuffer(p,np.uint8).reshape(-1,H,W).astype(np.float32)
y0,y1,x0,x1=90,300,220,480
def feat(g):
    gy,gx=np.gradient(g); return np.hypot(gx,gy)
win=np.outer(np.hanning(y1-y0),np.hanning(x1-x0)); ref=feat(f[480])[y0:y1,x0:x1]; R=np.conj(np.fft.fft2((ref-ref.mean())*win))
def sub(v,i):
    n=len(v); a,b,d=v[i-1],v[i],v[(i+1)%n]; i=i+(a-d)/(2*(a-2*b+d)+1e-9); return i-n if i>n/2 else i
off=[]; best=np.zeros(2)
for g in f:
    m=feat(g)
    for _ in range(2):
        iy,ix=np.round(best).astype(int); s=np.roll(m,(-iy,-ix),(0,1))[y0:y1,x0:x1]
        c=np.fft.ifft2(np.fft.fft2((s-s.mean())*win)*R).real; j=np.unravel_index(c.argmax(),c.shape)
        best=np.array([iy+sub(c[:,j[1]],j[0]),ix+sub(c[j[0]],j[1])])
    off.append(best)
off=np.array(off); np.save(D+'/off.npy',off); print(len(off),off.min(0),off.max(0),np.abs(np.diff(off,axis=0)).max(0))
