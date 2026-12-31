
const assert=require('node:assert/strict')
global.window=global
require('../web/yi-texts.js')
require('../web/yi-core.js')
const Y=YiCore
assert.equal(Y.book.length,64)
assert.equal(new Set(Y.book.map(b=>b.mask)).size,64)
assert.equal(Y.book.reduce((a,b)=>a+b.reading.length,0),450)
for(const [index,b] of Y.book.entries()){
 assert.equal(b.id,index+1)
 assert.equal(b.reading.length,b.id<=2?8:7)
 for(let j=1;j<=6;j++){
  assert.ok(b.reading[j].text.startsWith(Y.lineName(b.mask,j-1)),b.name+j)
  assert.ok(b.reading[j].image)
 }
 assert.ok(b.reading[0].meaning&&b.action&&b.reflect)
}
assert.equal(Y.pair('巽','离').id,37)
assert.equal(Y.pair('离','巽').id,50)
assert.equal(Y.reverse(Y.hex(37)).id,38)
assert.equal(Y.reverse(Y.hex(1)).id,1)
for(const b of Y.book)assert.equal(Y.reverse(Y.reverse(b)).id,b.id)
assert.equal(Y.cast([7,8,7,8,7,9]).after.id,63)
assert.equal(Y.cast([7,8,7,8,7,7]).before.id,37)
assert.equal(Y.cast([7,7,7,7,7,7]).delta,0)
assert.equal(Y.cast([9,9,9,9,9,9]).special.text.slice(0,2),'用九')
assert.equal(Y.cast([6,6,6,6,6,6]).special.text.slice(0,2),'用六')
assert.equal(Y.cast([7,8,8,9,6]),null)
assert.equal(Y.cast([7,8,8,9,6,10]),null)
let cases=0
for(const a of Y.book)for(const b of Y.book){
 const arr=Array.from({length:6},(_,j)=>{const x=a.reading[j+1].text.slice(0,2).includes('九'),y=b.reading[j+1].text.slice(0,2).includes('九');return x?(y?7:9):(y?6:8)})
 const r=Y.cast(arr)
 assert.equal(r.before.id,a.id)
 assert.equal(r.after.id,b.id)
 assert.equal(r.changes.length,arr.filter(n=>n===6||n===9).length)
 cases++
}
const ids=new Set()
for(let i=0;i<64;i++){
 const d=new Date(2026,11,1+i,0,0),e=new Date(2026,11,1+i,23,59)
 assert.equal(Y.daily(d).id,Y.daily(e).id);ids.add(Y.daily(d).id)
}
assert.equal(ids.size,64)
assert.equal(Y.suggest('家人找不到剪刀怎么整理').choices[0],48)
assert.equal(Y.suggest('家人怎么分工').choices[0],37)
assert.equal(Y.suggest('我想问节卦').choices[0],60)
console.log('PASS 64 hexagrams, 450 entries, '+cases+' changes, 64 daily readings, advice')
