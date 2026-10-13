"""Import formula AST and cached reference results; never execute workbook text."""
import json,sys
from pathlib import Path
import openpyxl
from openpyxl.formula.tokenizer import Tokenizer
from openpyxl.utils.cell import range_boundaries,get_column_letter
class Parser:
 def __init__(self,formula,sheet):
  self.t=[t for t in Tokenizer(formula).items if t.type!='WHITE-SPACE'];self.i=0;self.sheet=sheet
 def take(self):
  t=self.t[self.i];self.i+=1;return t
 def expr(self,p=0):
  t=self.take()
  if t.type=='OPERATOR-PREFIX': a=['unary',t.value,self.expr(4)]
  elif t.type=='PAREN' and t.subtype=='OPEN':
   a=self.expr();assert self.take().subtype=='CLOSE'
  elif t.type=='FUNC' and t.subtype=='OPEN':
   args=[]
   while self.t[self.i].subtype!='CLOSE':
    args.append(self.expr())
    if self.t[self.i].type=='SEP':self.take()
    else:break
   assert self.take().subtype=='CLOSE';a=['fn',t.value[:-1],args]
  elif t.subtype=='NUMBER':a=['lit',float(t.value)]
  elif t.subtype=='TEXT':a=['lit',t.value[1:-1].replace('""','"')]
  elif t.subtype=='RANGE':
   v=t.value.replace('$','');s=self.sheet
   if '!' in v:s,v=v.rsplit('!',1);s=s.strip("'")
   if ':' in v:
    c1,r1,c2,r2=range_boundaries(v);a=['range',s,[f'{get_column_letter(c)}{r}' for r in range(r1,r2+1) for c in range(c1,c2+1)]]
   else:a=['ref',s,v]
  else:raise ValueError(t)
  while self.i<len(self.t):
   t=self.t[self.i]
   if t.type=='OPERATOR-POSTFIX':self.take();a=['unary','%',a];continue
   prec={'=':1,'<>':1,'<':1,'>':1,'<=':1,'>=':1,'+':2,'-':2,'*':3,'/':3}.get(t.value,0) if t.type=='OPERATOR-INFIX' else 0
   if not prec or prec<=p:break
   self.take();a=['op',t.value,a,self.expr(prec)]
  return a
w=openpyxl.load_workbook(sys.argv[1]);v=openpyxl.load_workbook(sys.argv[1],data_only=True)
data={};expected={}
for s in w:
 data[s.title]={}
 for row in s:
  for c in row:
   if c.value is None:continue
   if c.data_type=='f':
    p=Parser(c.value,s.title);ast=p.expr();assert p.i==len(p.t), (c.coordinate,c.value,[(t.value,t.type,t.subtype) for t in p.t],p.i)
    data[s.title][c.coordinate]={'formula':c.value,'ast':ast}
    expected[s.title+'!'+c.coordinate]=v[s.title][c.coordinate].value
   else:data[s.title][c.coordinate]={'value':c.value}
root=Path(__file__).resolve().parents[1]
(root/'workbook.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
(root/'tests/reference.json').write_text(json.dumps(expected,ensure_ascii=False,indent=2))
print('Imported',len(expected),'formulas')
