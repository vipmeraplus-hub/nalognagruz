import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculator} from '../engine.js';
const w=JSON.parse(fs.readFileSync(new URL('../workbook.json',import.meta.url)));
const expected=JSON.parse(fs.readFileSync(new URL('reference.json',import.meta.url)));
test('Все формулы совпадают с сохранёнными результатами Excel',()=>{
 const c=calculator(w);
 for(const [key,value] of Object.entries(expected)){
  const [s,a]=key.split('!');const actual=c.cell(s,a);
  if(typeof value==='number')assert.ok(Math.abs(actual-value)<0.00001,`${key}: ${actual} != ${value}`);
  else assert.equal(actual,value??'',key);
 }
});
test('Границы применимости УСН и АУСН',()=>{
 for(const income of [19999999,20000000,59999999,60000000]){
  const c=calculator(w,{'Планируемые данные!B8':income});
  assert.equal(typeof c.cell('РАСЧЕТ ИТОГОВЫЙ','C5')==='number',income<20000000);
  assert.equal(typeof c.cell('РАСЧЕТ ИТОГОВЫЙ','C6')==='number',income>=20000000);
  assert.equal(typeof c.cell('РАСЧЕТ ИТОГОВЫЙ','C11')==='number',income<60000000);
 }
});
test('Зарплата: директор исключается из ИП, льготный тариф выше порога',()=>{
 const c=calculator(w,{'Зарплата!B11':100000,'Зарплата!C6':'Да'});
 assert.equal(c.cell('Зарплата','D35')-c.cell('Зарплата','D36'),1380000);
 assert.ok(Math.abs(c.cell('Зарплата','E11')-(40639.5*.3+(115000-40639.5)*.15))<1e-8);
});
test('ИП без работников: АУСН без взноса на травматизм',()=>{
 const o={};for(let i=11;i<=31;i++)o['Зарплата!B'+i]=i===11?0:null;
 const c=calculator(w,o);assert.equal(c.cell('Планируемые данные','B7'),0);
 assert.equal(c.cell('Расчеты для ИП','B59'),3360000);
});
