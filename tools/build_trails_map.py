# data/trails-map.json: העתק קל של trails.json לציור בלבד (סטייה של עד 3 מ׳). להריץ אחרי כל עדכון של trails.json
import json,math,sys
d=json.load(open('data/trails.json',encoding='utf-8'))
def dp(p,tol):
    if len(p)<3: return p
    k=math.cos(math.radians(p[0][1])); P=[(x*111320*k,y*110540) for x,y,*_ in p]
    keep=[False]*len(p); keep[0]=keep[-1]=True; st=[(0,len(p)-1)]
    while st:
        a,b=st.pop(); ax,ay=P[a]; dx,dy=P[b][0]-ax,P[b][1]-ay; L=dx*dx+dy*dy; best,i=0,None
        for j in range(a+1,b):
            x,y=P[j][0]-ax,P[j][1]-ay; t=max(0,min(1,(x*dx+y*dy)/L)) if L else 0
            e=math.hypot(x-t*dx,y-t*dy)
            if e>best: best,i=e,j
        if best>tol: keep[i]=True; st+=[(a,i),(i,b)]
    return [[round(v[0],5),round(v[1],5)] for v,q in zip(p,keep) if q]
out=[]
for f in d['features']:
    g=f['geometry']; ls=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
    s=[dp(l,3) for l in ls]
    out.append({"type":"Feature","properties":f['properties'],"geometry":{"type":g['type'],"coordinates":s[0] if g['type']=='LineString' else s}})
open('data/trails-map.json','w',encoding='utf-8').write(json.dumps({"type":"FeatureCollection","features":out},ensure_ascii=False,separators=(',',':')))
