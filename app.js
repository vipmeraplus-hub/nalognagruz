import {calculator} from './engine.js';
const w=await fetch('./workbook.json').then(r=>{if(!r.ok)throw new Error('Не удалось загрузить расчёты');return r.json()});
const P='Планируемые данные',Z='Зарплата',S='РАСЧЕТ ИТОГОВЫЙ';
const defaults={};
const specs=[['B8','Доход с НДС','₽'],['B10','Расходы с НДС','₽'],['B11','Входящий НДС к вычету','₽'],['B12','Расходы без НДС и зарплаты','₽']];
const rates=[['B19','Фиксированные взносы ИП','₽'],['B20','Предельный взнос ИП с доходов','₽'],['B21','Порог НДС на УСН','₽'],['B22','УСН «Доходы − расходы»','%'],['B23','Взнос на травматизм АУСН','₽']];
for(const [a] of [...specs,...rates])defaults[P+'!'+a]=w[P][a].value;
for(const a of ['C6','C7','E8','H8'])defaults[Z+'!'+a]=w[Z][a].value;
for(let i=11;i<=31;i++)defaults[Z+'!B'+i]=w[Z]['B'+i]?.value??null;
let state={...defaults},kind='ООО',selected=12;
try{const saved=JSON.parse(localStorage.getItem('tax-calculator-v1'));if(saved)for(const key of Object.keys(defaults)){const v=saved[key];if(v===null||typeof v==='number'&&Number.isFinite(v)&&v>=0||key===Z+'!C6'&&['Да','Нет'].includes(v))state[key]=v;}}catch{}
const money=v=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(v)+' ₽';
const pct=v=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(v*100)+'%';
const $=id=>document.getElementById(id);
function field(sheet,a,label,unit){const percent=unit==='%',v=state[sheet+'!'+a];return `<label class="field"><span>${label}</span><div class="input-wrap"><input aria-label="${label}" type="number" min="0" ${percent?'max="100"':''} step="any" required data-key="${sheet}!${a}" data-percent="${percent}" value="${percent?v*100:v}"><small>${unit}</small></div></label>`;}
$('business').innerHTML=specs.map(s=>field(P,...s)).join('');
$('rates').innerHTML=rates.map(s=>field(P,...s)).join('')+field(Z,'E8','МРОТ','₽');
$('payroll-settings').innerHTML=`<label class="field"><span>Льготный тариф МСП</span><div class="input-wrap"><select aria-label="Льготный тариф МСП" data-key="Зарплата!C6"><option ${state[Z+'!C6']==='Нет'?'selected':''}>Нет</option><option ${state[Z+'!C6']==='Да'?'selected':''}>Да</option></select></div></label>`+field(Z,'C7','Районный коэффициент','%')+field(Z,'H8','Взнос на травматизм','%');
function employees(){ $('employees').innerHTML=Array.from({length:21},(_,i)=>i+11).filter(i=>i===11||state[Z+'!B'+i]!==null).map(i=>`<div class="employee"><span>${i===11?'Директор ООО':'Сотрудник '+(i-11)}</span><input aria-label="Оклад: ${i===11?'директор':'сотрудник '+(i-11)}" type="number" min="${i===11?0:1}" step="any" required data-key="Зарплата!B${i}" value="${state[Z+'!B'+i]??0}">${i===11?'<span></span>':`<button aria-label="Удалить сотрудника ${i-11}" data-remove="${i}">×</button>`}</div>`).join('');$('add').disabled=!Array.from({length:20},(_,i)=>i+12).some(i=>state[Z+'!B'+i]===null);}
function render(){
 const error=$('error');
 const invalid=[...document.querySelectorAll('input')].find(e=>!e.checkValidity());
 const income=state[P+'!B8'];
 if(invalid||income<=0||income>250000000){error.hidden=false;error.textContent=income<=0?'Укажите годовой доход больше нуля.':income>250000000?'Эта Excel-модель рассчитана на доход до 250 млн ₽.':'Проверьте поля: суммы должны быть неотрицательными, оклады сотрудников — больше нуля.';for(const id of ['comparison','recommendation','breakdown'])$(id).innerHTML='';$('export').disabled=true;return;}
 error.hidden=true;$('export').disabled=false;
 const c=calculator(w,state),col=kind==='ООО'?'C':'H',s=kind==='ООО'?'Расчеты для ООО':'Расчеты для ИП';
 const rows=Array.from({length:9},(_,i)=>{const r=i+4;return {r,name:w[S]['B'+r].value,value:c.cell(S,col+r),share:c.cell(S,(kind==='ООО'?'D':'I')+r)}});
 const available=rows.filter(r=>typeof r.value==='number');const best=available.reduce((a,b)=>a.value<b.value?a:b);
 if(!available.some(r=>r.r===selected))selected=best.r;
 $('recommendation').innerHTML=`<div class="eyebrow">МИНИМАЛЬНАЯ НАГРУЗКА ПО МОДЕЛИ · ${kind}</div><h2>${best.name}</h2><div class="metrics"><div><b>${money(best.value)}</b><small>налоги и взносы за год</small></div><div><b>${pct(best.share)}</b><small>от годового дохода</small></div></div><p>Сравнение по условиям Excel. Проверьте все условия применения режима.</p>`;
 $('comparison').innerHTML=rows.map(r=>`<tr class="${r.r===best.r?'best ':''}${r.r===selected?'selected ':''}${typeof r.value!=='number'?'disabled':''}"><td><button data-row="${r.r}" ${typeof r.value!=='number'?'disabled':''}>${r.name}</button>${r.r===best.r?'<span class="tag">МИНИМАЛЬНАЯ НАГРУЗКА</span>':''}</td><td>${typeof r.value==='number'?money(r.value):'Не применяется'}</td><td>${typeof r.value==='number'?pct(r.share):'—'}</td></tr>`).join('');
 const maps=kind==='ООО'?[['B',5,20],['E',5,20],['H',5,20],['K',5,20],['B',28,43],['E',28,43],['H',28,43],['B',51,67],['E',51,67]]:[['B',5,19],['E',5,19],['H',5,19],['K',5,19],['B',26,40],['E',26,40],['H',26,40],['B',48,60],['E',48,60]];
 const [dc,start,end]=maps[selected-4],lc={B:'A',E:'D',H:'G',K:'J'}[dc];
 $('breakdown').innerHTML=`<h2>Расшифровка · ${rows[selected-4].name}</h2><p class="muted">${kind} · годовые суммы из расчётного листа</p>`+Array.from({length:end-start+1},(_,i)=>start+i).filter(i=>w[s][lc+i]?.value&&w[s][dc+i]).map(i=>{const v=c.cell(s,dc+i),label=w[s][lc+i].value;return `<div class="detail-row"><span>${label}<br><code>${dc+i}</code></span><b>${typeof v==='number'?(/ДОЛЯ/.test(label)?pct(v):money(v)):v}</b></div>`;}).join('');
 const annual=kind==='ООО'?35:36;
 $('payroll-summary').textContent=`${c.cell(P,kind==='ООО'?'B6':'B7')} чел. · ФОТ за год: ${money(c.cell(Z,'D'+annual))} · Взносы: ${money(c.cell(Z,'E'+annual)+c.cell(Z,'F'+annual))}`;
 if(available.some(r=>r.value<0)){error.hidden=false;error.textContent='В исходной модели получилась отрицательная налоговая нагрузка. Проверьте расчёт и особенности формул ниже.';}
 try{localStorage.setItem('tax-calculator-v1',JSON.stringify(state));}catch{}
}
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset.key)return;state[t.dataset.key]=t.tagName==='SELECT'?t.value:t.value===''?null:Number(t.value)/(t.dataset.percent==='true'?100:1);render();});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.kind){kind=b.dataset.kind;document.querySelectorAll('[data-kind]').forEach(x=>x.classList.toggle('active',x===b));render();}if(b.dataset.row){selected=Number(b.dataset.row);render();}if(b.dataset.remove){state[Z+'!B'+b.dataset.remove]=null;employees();render();}});
$('add').onclick=()=>{const i=Array.from({length:20},(_,i)=>i+12).find(i=>state[Z+'!B'+i]===null);if(i){state[Z+'!B'+i]=28000;employees();render();}};
$('reset').onclick=()=>{localStorage.removeItem('tax-calculator-v1');location.reload();};
$('export').onclick=()=>{const c=calculator(w,state),col=kind==='ООО'?'C':'H';const rows=[['Форма','Режим','Налоги и взносы, руб.','Доля в доходах']];for(let r=4;r<=12;r++)rows.push([kind,w[S]['B'+r].value,c.cell(S,col+r),c.cell(S,(kind==='ООО'?'D':'I')+r)]);const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Налоговая нагрузка — '+kind+'.csv';a.click();URL.revokeObjectURL(url);};
employees();render();
