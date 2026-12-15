# stabilise, key out the green, grade, loop. usage: grade.py DIR [FRAME]   (FRAME writes one.png only)
import numpy as np, subprocess, sys
from multiprocessing import Pool
from scipy import ndimage as nd
D=sys.argv[1]; A,B,XF=312,605,14; N=B+XF-A
SW,SH,OW,OH=2560,1440,1280,720; Z=1968/OW; X0,Y0=199,150
off=nd.gaussian_filter1d(np.load(D+'/off.npy')*4,1.2,axis=0)
def ss(x,a,b):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
yy,xx=np.mgrid[0:OH,0:OW]; u,v=xx/OW-.5,yy/OH-.5
basis=np.stack([np.ones_like(u),u,v,u*u,v*v,u*v],-1)
bgm=np.ones((OH,OW),bool); bgm[20:,420:1060]=False
st=(slice(None,None,12),)*2; P=np.linalg.pinv(basis[st][bgm[st]])
ys=Y0+(yy+.5)*Z-.5; xs=X0+(xx+.5)*Z-.5
def frame(raw,k):
    a=raw.astype(np.float32); dy,dx=off[k]
    f=np.stack([nd.map_coordinates(nd.uniform_filter(a[...,c],2),[ys+dy,xs+dx],order=1,mode='nearest') for c in range(3)],-1)
    bg=basis@(P@f[st][bgm[st]])
    d=nd.gaussian_filter(np.abs(f-bg).max(-1),1.1)
    hard=nd.binary_fill_holes(nd.binary_closing(d>20,iterations=3)); lab,n=nd.label(hard)
    if n: s=np.bincount(lab.ravel()); s[0]=0; hard=lab==s.argmax()
    core=nd.binary_erosion(hard,iterations=2)
    m=np.maximum(ss(d,14,34)*nd.binary_dilation(hard,iterations=2),core); m=nd.gaussian_filter(m.astype(np.float32),.8)[...,None]
    fg=np.clip(f-np.array([3,9,2]),0,255)/255
    l=(fg@np.array([.3,.59,.11]))[...,None]
    blue=ss(np.minimum(fg[...,1],fg[...,2])-fg[...,0],.02,.25)[...,None]; org=ss(fg[...,0]-fg[...,2],.08,.3)[...,None]
    fg=l+(fg-l)*(1.35+.55*blue+.25*org); fg=fg*(.84+.34*blue+.3*org); fg[...,2]+=.1*blue[...,0]
    fg=np.clip(fg,0,None); fg=(fg/(1+.12*fg))**1.18*1.12
    return np.clip(fg*m*255,0,255).astype(np.uint8)   # background is true black
def part(r):
    a,b=r; p=subprocess.Popen(['ffmpeg','-v','error','-i',D+'/src.webm','-vf',f'fps=30,trim=start_frame={a}:end_frame={b}','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
    out=np.stack([frame(np.frombuffer(p.stdout.read(SW*SH*3),np.uint8).reshape(SH,SW,3),k) for k in range(a,b)]); np.save(f'{D}/p{a}.npy',out); return a
if __name__=='__main__':
    if len(sys.argv)>2:
        k=int(sys.argv[2]); part((k,k+1)); subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{OW}x{OH}','-i','-',D+'/one.png'],input=np.load(f'{D}/p{k}.npy').tobytes()); sys.exit()
    e=np.linspace(A,A+N,15).astype(int); rs=list(zip(e[:-1],e[1:]))
    with Pool(7) as p: print(p.map(part,rs,1))
    fr=np.concatenate([np.load(f'{D}/p{a}.npy',mmap_mode='r') for a,_ in rs])
    w=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{OW}x{OH}','-r','30','-i','-','-an','-c:v','libx264','-preset','veryslow','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',D+'/kingfisher.mp4'],stdin=subprocess.PIPE)
    for i in range(XF,N):      # the tail dissolves into the head
        o=fr[i]; t=(i-(N-XF)+1)/(XF+1)
        if t>0: o=(o*(1-t)+fr[i-(N-XF)]*t).astype(np.uint8)
        w.stdin.write(o.tobytes())
    w.stdin.close(); w.wait()
