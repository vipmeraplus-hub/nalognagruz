export function calculator(workbook, overrides = {}) {
 const cache=new Map(), active=new Set();
 const num=v=>v==null?0:typeof v==='number'?v:(()=>{throw new Error('Нечисловое значение в расчете')})();
 function cell(sheet,address){
  const key=sheet+'!'+address;
  if(Object.hasOwn(overrides,key))return overrides[key];
  if(cache.has(key))return cache.get(key);
  if(active.has(key))throw new Error('Циклическая формула: '+key);
  active.add(key);const c=workbook[sheet]?.[address];
  const value=c?.ast?evaluate(c.ast):(c?.value??null);
  active.delete(key);cache.set(key,value);return value;
 }
 function evaluate(a){
  const [kind,x,y,z]=a;
  if(kind==='lit')return x;
  if(kind==='ref')return cell(x,y);
  if(kind==='range')return y.map(c=>cell(x,c));
  if(kind==='unary'){const n=num(evaluate(y));return x==='%'?n/100:x==='-'?-n:n;}
  if(kind==='op'){
   const l=evaluate(y),r=evaluate(z);
   switch(x){case '+':return num(l)+num(r);case '-':return num(l)-num(r);case '*':return num(l)*num(r);case '/':if(num(r)===0)throw new Error('Деление на ноль');return num(l)/num(r);case '=':return l===r;case '<>':return l!==r;case '<':return num(l)<num(r);case '>':return num(l)>num(r);case '<=':return num(l)<=num(r);case '>=':return num(l)>=num(r);}
  }
  if(kind==='fn'){
   if(x==='IF')return evaluate(y[evaluate(y[0])?1:2]);
   const vals=y.map(evaluate).flat();
   if(x==='OR')return vals.some(Boolean);
   if(x==='COUNTA')return vals.filter(v=>v!==null).length;
   const ns=vals.filter(v=>typeof v==='number');
   if(x==='SUM')return ns.reduce((s,v)=>s+v,0);
   if(x==='MIN')return ns.length?Math.min(...ns):0;
   if(x==='MAX')return ns.length?Math.max(...ns):0;
  }
  throw new Error('Неизвестная операция: '+x);
 }
 return {cell};
}
