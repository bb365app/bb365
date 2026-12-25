import re
# right half of the mark, then mirrored about x=60
R="M60 42 C65 42 66.5 41 68 39.4 C71.5 43.6 78.5 42.6 81.4 37.6 C83.2 35 86.4 34.4 88.6 35.8 C90.2 30.6 96.8 29.4 100.6 34.4 C100.6 27.4 99.4 20.6 96 15.6 L91.6 14.6 C88.4 13.6 88 8.8 91 7.2 C95 5 100.4 5.8 102.4 9.6 C106 16.4 113.4 24 115 33.4 C116.2 40.6 113.6 45.4 108.6 47.8 C104.6 53.4 97.4 55.4 91.4 52.6 C92 61.4 84.4 70.4 75.4 77.2 C73.4 83 67 84.4 66.6 90 C66.8 94.4 72 95.8 78 96.6 L78 107 L60 107 Z"
def mirror(d):
    n=re.findall(r'[MCLZ]|-?[\d.]+',d); o=[];x=True
    for t in n:
        if t in 'MCLZ': o.append(t); x=True
        else: o.append(f'{120-float(t):g}' if x else t); x=not x
    return ' '.join(o)
L=mirror(R)
def mark(fg='#141210',cut=None,head=True,lines=True):
    s=f'<path d="{R} {L}" fill="{fg}"/>'
    if head: s+=f'<path fill-rule="evenodd" fill="{fg}" d="M60 9.5a13.2 13.2 0 1 0 0 26.4a13.2 13.2 0 1 0 0-26.4M60 18.3a4.4 4.4 0 1 1 0 8.8a4.4 4.4 0 1 1 0-8.8"/>'
    if cut and lines: s+=f'<g fill="none" stroke="{cut}" stroke-width="2.6" stroke-linecap="round"><path d="M60 47.5V88"/><path d="M41 53c4 8 13 9.5 19 4.5c6 5 15 3.5 19-4.5"/><path d="M50.5 71h19M51.5 79h17"/></g>'
    return s
svg=lambda inner,vb='0 0 120 120',st='':f'<svg viewBox="{vb}" style="{st}">{inner}</svg>'
plate='<path fill-rule="evenodd" fill="currentColor" d="M50 3a47 47 0 1 0 0 94a47 47 0 1 0 0-94M50 37a13 13 0 1 1 0 26a13 13 0 1 1 0-26"/>'
Y,K,C='#ffbe0b','#141210','#f4ecdd'
icon=lambda bg,fg,cut,px,r=.225:f'<div style="width:{px}px;height:{px}px;border-radius:{px*r}px;background:{bg};display:grid;place-items:center">{svg(mark(fg,cut),"2 1 116 116",f"width:{px*.8}px;height:{px*.8}px")}</div>'
O=lambda c:f'<svg viewBox="0 0 100 100" style="height:.62em;margin:0 .02em;color:{c};vertical-align:-.035em"><path fill-rule="evenodd" fill="currentColor" d="M50 2a48 48 0 1 0 0 96a48 48 0 1 0 0-96M50 36a14 14 0 1 1 0 28a14 14 0 1 1 0-28"/></svg>'
word=lambda c,o:f'<span style="font:400 84px/1 Lalezar;letter-spacing:.005em;color:{c}">BICEPT{O(o)}R</span>'
wordR=lambda c,o:f'<span style="font:900 66px/1 Rubik;letter-spacing:-.01em;color:{c}">BICEPT{O(o).replace(".62em",".74em").replace("-.035em","-.04em")}R</span>'
css=open('../type/t.html').read().split('<style>')[1].split('body{')[0].replace("url('","url('type/")
h=f'''<meta charset=utf8><style>{css}body{{margin:0;font-family:Rubik}}.r{{display:flex;gap:34px;align-items:center;padding:30px}}</style>
<div class=r style="background:{Y}">{svg(mark(K,Y),"0 0 120 112","height:330px")}{svg(mark(K,None),"0 0 120 112","height:330px")}<div>{word(K,K)}<br><br>{wordR(K,'#e5232b')}<br><br><span style="font:400 84px/1 Lalezar">بايسبتور</span></div></div>
<div class=r style="background:{K}">{icon(Y,K,Y,180)}{icon('#e5232b',C,'#e5232b',180)}{icon(C,K,C,180)}{icon(K,Y,K,180)}{icon(Y,K,Y,90)}{icon(Y,K,None,60)}{icon(Y,K,None,40)}{icon(Y,K,None,29)}<div>{word(C,Y)}</div></div>'''
open('logo.html','w').write(h)
if __name__=='__main__': open('mark.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 112">{mark(K,None)}</svg>')
