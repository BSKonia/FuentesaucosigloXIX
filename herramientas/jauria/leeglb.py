"""Lee un .glb con esqueleto y lo posa en un instante de su animación."""
import json,struct,numpy as np
def carga(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; T={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]; k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; s=np.dtype(T).itemsize*k; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',s)
        r=np.lib.stride_tricks.as_strided(np.frombuffer(B,'u1',count=st*(a['count']-1)+s,offset=o),(a['count'],s),(st,1)).copy().view(T).reshape(a['count'],k); return r.astype(float)/{'u1':255,'<u2':65535}.get(T,1) if a.get('normalized') else r
    return j,acc
def mat(t,r,s):
    x,y,z,w=r; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); M=np.eye(4); M[:3,:3]=R*s; M[:3,3]=t; return M
class Glb:
    def __init__(s,f):
        s.j,s.acc=carga(f); j=s.j; N=j['nodes']; s.padre={c:i for i,n in enumerate(N) for c in n.get('children',[])}
        s.can={}; a=j['animations'][0]
        for c in a['channels']: q=a['samplers'][c['sampler']]; s.can[(c['target']['node'],c['target']['path'])]=(s.acc(q['input'])[:,0],s.acc(q['output']))
        s.dur=max(v[0][-1] for v in s.can.values())
    def val(s,i,p,t,d):
        if (i,p) not in s.can: return np.array(s.j['nodes'][i].get(p,d),float)
        T,V=s.can[(i,p)]; k=np.clip(np.searchsorted(T,t)-1,0,max(0,len(T)-2)); u=0 if len(T)<2 else np.clip((t-T[k])/(T[k+1]-T[k]),0,1); a,b=V[k],V[min(k+1,len(T)-1)]
        if p=='rotation' and a@b<0: b=-b
        r=a*(1-u)+b*u; return r/np.linalg.norm(r) if p=='rotation' else r
    def mundos(s,t):
        W={}
        def w(i):
            if i in W: return W[i]
            n=s.j['nodes'][i]; M=np.array(n['matrix']).reshape(4,4).T if 'matrix' in n and not any((i,p) in s.can for p in('translation','rotation','scale')) else mat(s.val(i,'translation',t,[0,0,0]),s.val(i,'rotation',t,[0,0,0,1]),s.val(i,'scale',t,[1,1,1])); W[i]=w(s.padre[i])@M if i in s.padre else M; return W[i]
        for i in range(len(s.j['nodes'])): w(i)
        return W
    def piezas(s):
        for i,n in enumerate(s.j['nodes']):
            if 'mesh' in n:
                for p in s.j['meshes'][n['mesh']]['primitives']: yield i,n.get('skin'),p
    def pose(s,t,sin=()):
        W=s.mundos(t); L=[];F=[];b=0
        for i,sk,p in s.piezas():
            A=p['attributes']; P=s.acc(A['POSITION']).astype(float); H=np.c_[P,np.ones(len(P))]
            if sk is None: Q=(H@W[i].T)[:,:3]
            else:
                S=s.j['skins'][sk]; IB=s.acc(S['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); JM=np.array([W[k]@IB[q] for q,k in enumerate(S['joints'])]); J=s.acc(A['JOINTS_0']).astype(int); w=s.acc(A['WEIGHTS_0']); Q=np.einsum('vk,vkab,vb->va',w,JM[J],H)[:,:3]
            L.append(Q); F.append(s.acc(p['indices']).astype(int).reshape(-1,3)+b); b+=len(Q)
        return np.concatenate(L),np.concatenate(F),W
