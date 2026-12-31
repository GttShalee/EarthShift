// Annual, dimensionless scenario model. People in millions. No external data.
const World = (() => {
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
  const sum=(a,f)=>a.reduce((v,x,i)=>v+f(x,i),0)
  const regions=[
    // name, role, longitude, latitude, people, food potential, rainfall, tree cover, river source
    ['岚峰','西陆雪源 · 水电枢纽',-31,36,32,39,1.25,.55,-1],
    ['澄川','大河下游 · 谷物出口',-12,14,85,131,.48,.32,0],
    ['南栖','热带林带 · 农林经济',-23,-20,53,66,1.07,.69,1],
    ['北辰','东陆高原 · 能源基地',29,41,51,48,1.12,.41,-1],
    ['临海','沿海都会 · 制造中心',37,5,113,81,.69,.27,3],
    ['赤屿','干旱岛陆 · 进口依赖',44,-26,29,24,.64,.19,-1],
    ['寒湾','南部群岛 · 海运枢纽',6,-43,15,12,.89,.36,-1],
    ['云脊','远西山地 · 河流源头',-105,28,44,61,1.18,.52,-1],
    ['碧原','远西平原 · 粮食产地',-108,-15,64,96,.62,.38,7],
    ['长昼','北方大陆 · 工业走廊',137,21,98,89,.9,.33,-1],
    ['暮港','南方海岸 · 港口城市',165,-21,35,41,.77,.42,9],
    ['风礁','季风群岛 · 林业基地',102,-40,18,25,1,.64,-1]
  ].map(([name,role,lon,lat,p,land,wet,trees,up])=>({name,role,lon,lat,p,land,wet,trees,up}))
  const neutral={dam:0,rain:0,forest:0,solar:0,trade:0,farm:0}
  const defaults={...neutral,dam:65,region:0,start:2030,seed:42,pulse:false}
  const rad=Math.PI/180
  const links=regions.map(a=>regions.map(b=>Math.exp(1.8*(
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos((a.lon-b.lon)*rad)+
    Math.sin(a.lat*rad)*Math.sin(b.lat*rad)))))
  function random(seed) {
    let x=seed|0
    return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
  }
  function run(config, noMigration=false) {
    const rng=random(config.seed)
    let state=regions.map(r=>({pop:r.p,forest:r.trees,price:1,soil:1,wealth:1,stress:0,low:0}))
    let heat=1, frames=[]
    for(let year=2025;year<=2100;year++){
      const weather=(rng()-.5)*.24
      const active=year>=config.start && (!config.pulse || year===config.start)
      const rows=[]
      // River network is topologically sorted. Retention means net diversion.
      regions.forEach((r,i)=>{
        const a=i===config.region && active?config:neutral
        const s=state[i], up=r.up<0?0:rows[r.up].out
        const rain=Math.max(.03,r.wet*(1+weather+(rng()-.5)*.42-.065*(heat-1))+
                            .35*(s.forest-r.trees))*(1+a.rain/100)
        const flow=rain+.66*up
        const out=flow*(1-a.dam/100)
        const water=flow*(.82+.38*s.forest)/(1+.42*(s.pop/r.p-1)+a.farm*.004)
        const clean=clamp(.18+(year-2025)*.005+a.solar/100)
        const energy=clamp(.88+.36*clean+.52*(flow-out)+.17*(s.wealth-1)-.2*(s.pop/r.p-1),.35,1.5)
        const area=clamp(1+.75*(r.trees-s.forest)+a.farm/100,.4,1.65)
        const crop=r.land*area*s.soil*Math.min(1.06,water)*Math.sqrt(energy)*
                   Math.max(.5,1-.057*(heat-1))*(1+.003*(year-2025))
        const gap=crop-s.pop
        const exports=Math.max(0,gap)*(1-a.trade/100)
        const emissions=s.pop*Math.max(0,energy-.46*(flow-out))*(1-clean)
        rows.push({...s,water,out,rain,energy,crop,gap,exports,emissions,area,policy:a})
      })
      // Distribute each surplus among deficit regions, then limit by demand.
      const trade=rows.map((r,i)=>{
        const weights=rows.map((d,j)=>Math.max(0,-d.gap)*links[i][j])
        const total=sum(weights,w=>w)
        return weights.map(w=>total?r.exports*w/total:0)
      })
      rows.forEach((r,i)=>{
        const supply=sum(trade,t=>t[i])
        const factor=supply?Math.min(1,-r.gap/supply):0
        trade.forEach(t=>t[i]*=factor)
      })
      rows.forEach((r,i)=>{
        const s=state[i]
        r.imports=sum(trade,t=>t[i])
        r.sales=sum(trade[i],t=>t)
        r.food=(r.crop+r.imports-r.sales)/s.pop
        r.price=.5*s.price+.5*clamp(1+.95*(1-r.food)+.28*(1-r.crop/s.pop)+.2*(1-r.energy),.6,3)
        r.wealth=clamp(.78*s.wealth+.22*(.55*r.energy+.45/r.price+.42*r.sales/s.pop),.35,1.8)
        r.stress=clamp(.83*(1-r.food)+.37*(1-r.water)+.32*(1-r.wealth))
        r.score=r.wealth-.74*r.stress-.23*r.price
        // Three bad harvests lower soil resilience until recovery.
        r.low=r.water<(config.threshold??.68)?s.low+1:0
        r.soil=clamp(s.soil+.035*(1-s.soil)+.012*(s.forest-regions[i].trees)-
                      .02*Math.max(0,r.area-1)-(r.low>=3?.045:0),.58,1.08)
        r.forest=clamp(s.forest+.035*(regions[i].trees-s.forest)+r.policy.forest*.0006-
                       .009*Math.max(0,r.price-1)-.012*Math.max(0,r.area-1),.05,.9)
      })
      const migration=rows.map((r,i)=>{
        const pull=rows.map((d,j)=>Math.max(0,d.score-r.score-.04)*links[i][j]*d.pop)
        const total=sum(pull,w=>w)
        const leaving=noMigration?0:r.pop*clamp(.003+.034*r.stress+.008*Math.max(0,1-r.wealth),0,.05)
        return pull.map(w=>total?leaving*w/total:0)
      })
      rows.forEach((r,i)=>{
        r.depart=sum(migration[i],x=>x)
        r.net=sum(migration,t=>t[i])-r.depart
        r.pop=state[i].pop*(1+.009-.00015*(year-2025)-.014*r.stress)+r.net
        delete r.policy
      })
      const pop=sum(rows,r=>r.pop)
      const avg=key=>sum(rows,r=>r[key]*r.pop)/pop
      const emissions=sum(rows,r=>r.emissions)
      frames.push({year,rows,migration,trade,heat,pop,emissions,price:avg('price'),energy:avg('energy'),
        crop:sum(rows,r=>r.crop),forest:sum(rows,r=>r.forest)/rows.length,
        depart:sum(rows,r=>r.depart),stress:avg('stress')})
      heat+=.000032*emissions-.007*sum(rows,(r,i)=>r.forest-regions[i].trees)/rows.length
      state=rows
    }
    return frames
  }
  function pair(config,noMigration=false){
    return [run({...config,...neutral},noMigration),run(config,noMigration)]
  }
  return {run,pair,regions,defaults,neutral,random}
})()
if(typeof module!=='undefined') module.exports=World
