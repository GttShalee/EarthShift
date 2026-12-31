const test=require('node:test')
const assert=require('node:assert/strict')
const W=require('./engine')
test('identical worlds until policy and exact replay with same weather',()=>{
 const [a,b]=W.pair(W.defaults)
 assert.deepEqual(a.slice(0,5),b.slice(0,5))
 assert.deepEqual(a,W.run({...W.defaults,...W.neutral}))
 assert.deepEqual(b,W.run(W.defaults))
 assert.ok(a[5].rows[1].water>b[5].rows[1].water)
 assert.ok(a[5].rows[0].energy<b[5].rows[0].energy)
})
test('balanced food and migration flows, stable extremes',()=>{
 for(let region=0;region<12;region++){
   const sign=region%2?1:-1
   const series=W.run({...W.defaults,region,rain:60*sign,forest:50*sign,
     solar:sign>0?60:-30,trade:100,farm:sign>0?50:-40,dam:90})
   for(const f of series){
     const total=k=>f.rows.reduce((s,r)=>s+r[k],0)
     assert.ok(Math.abs(total('net'))<1e-9)
     assert.ok(Math.abs(total('imports')-total('sales'))<1e-9)
     for(const r of f.rows){
       assert.ok(Object.values(r).every(Number.isFinite))
       assert.ok(r.pop>0 && r.soil>=.58 && r.forest<=.9)
       assert.ok(r.sales<=r.exports+1e-9)
     }
   }
 }
})
test('one-year rainfall perturbation changes threshold and later production',()=>{
 const [a,b]=W.pair({...W.defaults,region:5,start:2034,dam:0,rain:-1,pulse:true})
 assert.deepEqual(a.slice(0,9),b.slice(0,9))
 assert.ok(Math.abs(b[9].rows[5].rain/a[9].rows[5].rain-.99)<1e-10)
 assert.equal(a[9].rows[5].low,0)
 assert.equal(b[9].rows[5].low,8)
 assert.ok(b[10].rows[5].crop<a[10].rows[5].crop)
 assert.ok(Math.abs(a[25].pop-b[25].pop)>.1)
})
test('migration ablation stops all flows',()=>{
 const pair=W.pair(W.defaults,true)
 for(const s of pair)assert.ok(s.every(f=>f.depart===0))
})
test('the selected large effect is sensitive to the assumed threshold',()=>{
 for(const threshold of [.67,.69]){
   const [a,b]=W.pair({...W.defaults,region:5,start:2034,dam:0,rain:-1,pulse:true,threshold})
   assert.ok(Math.abs(a[25].pop-b[25].pop)<.002)
 }
})
