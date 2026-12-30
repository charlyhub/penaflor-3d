# junta las medidas de 11_visibles.cjs en datos/visibles.json. uso: python3 12_junta_visibles.py /tmp/pvs-*.json
import json,sys,os
S={}; f=n=None; largo=6
for p in sys.argv[1:]:
    d=json.load(open(p)); assert f in(None,d['firma']) and n in(None,d['n']),p; f,n,largo=d['firma'],d['n'],d['largo']; S[d['id']]=d['seg']
json.dump({'firma':f,'n':n,'largo':largo,'C':S},open(os.path.join(os.path.dirname(__file__),'../datos/visibles.json'),'w'),separators=(',',':')); print(list(S),n,f)
