const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const paths={
 play:'M6 4L20 12L6 20Z',pause:'M6 5h4v14H6ZM14 5h4v14h-4Z',
 reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 center:'M12 2v4m0 12v4M2 12h4m12 0h4M4 12a8 8 0 1 1 16 0 8 8 0 0 1-16 0M10 12h4',
 start:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
 dam:'M2 8q2 2 5 0t5 0 5 0 5 0M2 13q2 2 5 0t5 0 5 0 5 0M2 18q2 2 5 0t5 0 5 0 5 0',
 rain:'M6 15a5 5 0 0 1 0-10 6 6 0 0 1 11 3 4 4 0 0 1 1 8M10 14l-2 6m7-6-2 6',
 forest:'M4 18C0 5 14 7 20 3q3 18-14 16M3 22l12-11',
 solar:'M13 2 4 14h7l-1 8 10-13h-8Z',
 farm:'M12 22V7m0 12Q3 19 3 11q8 0 9 8m0-4q1-8 9-8 0 8-9 8M12 10Q5 6 7 2q6 1 5 8',
 trade:'M3 7h18l-5-5M21 17H3l5 5'
}
const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
$$('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const presets=[
 ['上游截流',0,{dam:65}],['季风衰退',1,{rain:-30}],['粮食禁运',8,{trade:100}],
 ['森林复育',2,{forest:35}],['能源转型',4,{solar:45}],['农业扩张',1,{farm:30}],
 ['复合危机',1,{rain:-25,farm:25,trade:70}],['微小扰动',5,{rain:-1,pulse:true,start:2034,seed:42}],['无干预',0,{}],['自定义',0,{}]
]
const params=[
 ['start','干预起点',2026,2099,1,' 年'],['dam','水电引流比例',0,90,1,'%'],
 ['rain','年降雨变化',-60,60,1,'%'],['forest','森林修复力度',-50,50,1,''],
 ['solar','清洁能源占比变化',-30,60,1,' pp'],['farm','耕地扩张幅度',-40,50,1,'%'],
 ['trade','粮食出口限制',0,100,1,'%']
]
const stats=[
 ['pop','全球人口','亿人',.01,2],['crop','粮食产量','百万份',1,1],
 ['price','粮价指数','',100,1],['depart','年迁移人数','万人',100,1],
 ['energy','供能指数','',100,1],['forest','平均森林覆盖率','%',100,2],['heat','温升指数','',1,3],
 ['emissions','排放指数','',1,1]
]
const cfg={...World.defaults},regions=World.regions
let runs,year=2050,branch=1,layer=0,chosen=-1,speed=1,playing,tab=0,ablation
const globe=planet(i=>{chosen=i;detail()})
const options=(items)=>items.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')
$('#scenario').innerHTML=options(presets.map(x=>x[0]))
$('#region').innerHTML=options(regions.map(x=>x.name))
const sliders=params.map(([k,label,min,max,step,unit])=>{
 const line=document.createElement('label')
 line.className='param'
 line.innerHTML='<div><span>'+icon(k)+'</span>'+label+'</div><output></output><input aria-label="'+label+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">'
 $('#sliders').append(line)
 const el=line.querySelector('input')
 el.oninput=()=>{
   cfg[k]=+el.value
   if(k!=='start'||$('#scenario').value==='7')$('#scenario').value=presets.length-1
   if(year<cfg.start)year=Math.min(2100,cfg.start+10)
   calculate()
 }
 return ()=>{
   el.value=cfg[k];fill(el)
   line.querySelector('output').textContent=(min<0&&cfg[k]>0?'+':'')+cfg[k]+unit
 }
})
function fill(el){el.style.setProperty('--x',100*(el.value-el.min)/(el.max-el.min)+'%')}
function delta(a,b){
 if(Math.abs(a)<1e-10)return b?'新增':'无变化'
 const n=100*(b/a-1)
 return Math.abs(n)<.000001?'无变化':(n>0?'+':'−')+(Math.abs(n)<.01?Math.abs(n).toPrecision(2):Math.abs(n).toFixed(2))+'%'
}
function stat(label,value){return '<div class="stat"><span>'+label+'</span><b>'+value+'</b></div>'}
function toggle(sel,i){$$(sel+' button').forEach((b,j)=>b.classList.toggle('on',j===i))}
function bind(sel,fn){$$(sel+' button').forEach((b,i)=>b.onclick=()=>{toggle(sel,i);fn(i)})}
function pause(){clearInterval(playing);playing=null;$('#play').innerHTML=icon('play')}
function play(){
 if(playing)return pause()
 if(year===2100)year=2024
 playing=setInterval(()=>{year++;draw();if(year===2100)pause()},520/speed)
 $('#play').innerHTML=icon('pause')
}
$('#play').onclick=play
$('#speed').onclick=()=>{
 speed=speed===4?1:speed*2;$('#speed').textContent=speed+'×'
 if(playing){pause();play()}
}
$('#time').oninput=e=>{pause();year=+e.target.value;draw()}
$('#scenario').onchange=e=>{
 if(+e.target.value===presets.length-1)return
 const [,region,policy]=presets[e.target.value]
 Object.assign(cfg,World.neutral,{pulse:false},policy,{region})
 if(cfg.pulse)year=2050
 if(year<cfg.start)year=cfg.start
 chosen=-1;calculate();globe.focus(region)
}
function target(i){
 cfg.region=i;chosen=-1;$('#scenario').value=presets.length-1
 calculate();showTab(0);globe.focus(i)
}
$('#region').onchange=e=>target(+e.target.value)
$('#reset').onclick=()=>{
 pause();Object.assign(cfg,World.defaults);year=2050;layer=0;chosen=-1;speed=1
 $('#speed').textContent='1×';$('#scenario').value=0;toggle('#layers',0)
 $('#center').click();showTab(0);calculate()
}
bind('.duration',i=>{
 if(i===2){
   $('#scenario').value=7;$('#scenario').onchange({target:$('#scenario')});pulseReport()
   return
 }
 cfg.pulse=i===1;$('#scenario').value=presets.length-1;calculate()
})
$('#seed').onclick=()=>{if($('#scenario').value==='7')$('#scenario').value=presets.length-1;cfg.seed=(cfg.seed+1)%10000;calculate()}
function calculate(){
 toggle('.duration',cfg.pulse?1:0)
 sliders.forEach(f=>f())
 $('#region').value=cfg.region
 $('#seed').textContent='天气种子 '+cfg.seed+'　↻ 更换天气'
 runs=World.pair(cfg);ablation=null
 branch=1;toggle('#ab',1);draw()
}
function showTab(i){
 tab=i;toggle('.tabs',i);$('#controls').hidden=!!i;$('#effects').hidden=!i
 if(i)effects()
}
bind('.tabs',showTab)
bind('#ab',i=>{branch=i;draw()})
bind('#layers',i=>{layer=i;draw()})
$('#trace').onclick=()=>showTab(1)
function detail(){
 const el=$('#detail')
 el.hidden=chosen<0
 if(el.hidden)return
 const r=regions[chosen], [a,b]=runs.map(t=>t[year-2025].rows[chosen])
 const d=[a,b][branch]
 el.innerHTML='<div class="flex"><b>'+r.name+' · '+(branch?'B':'A')+'</b><button>×</button></div><small>'+r.role+'</small>'+
   [['pop','人口',100,' 万'],['crop','产量',1,' 百万份'],['price','粮价',100,''],['water','水资源',100,''],['energy','供能',100,''],['forest','森林',100,'%']].map(([k,l,m,u])=>
    stat(l,(d[k]*m).toFixed(1)+u+(branch?'　'+delta(a[k],b[k]):''))).join('')+
   '<button class="line">在这里调整变量</button>'
 el.querySelector('button').onclick=()=>{chosen=-1;detail()}
 el.querySelector('.line').onclick=()=>target(chosen)
}
function chart(k,large=false){
 const w=large?560:130,h=large?170:56
 const vals=runs.map(series=>series.map(f=>f[k]))
 const lo=Math.min(...vals.flat()),hi=Math.max(...vals.flat())
 const y=v=>h-5-(v-lo)/(hi-lo||1)*(h-10)
 const points=v=>v.map((n,i)=>(i*w/75).toFixed(1)+','+y(n).toFixed(2)).join(' ')
 const t=year-2025,x=t*w/75
 return '<svg viewBox="0 0 '+w+' '+h+'" fill="none"><path d="M'+((cfg.start-2025)*w/75)+' 0v'+h+'" stroke="#ffbd7880" stroke-dasharray="2 3"/>'+
 '<polyline points="'+points(vals[0])+'" stroke="#95a7be" stroke-width="1.6" stroke-dasharray="3 3"/>'+
 '<polyline points="'+points(vals[1])+'" stroke="#6aefd1" stroke-linejoin="round" stroke-width="1.7"/>'+
 '<path d="M'+x+' 0v'+h+'" stroke="#cedcf477"/><circle cx="'+x+'" cy="'+y(vals[1][t])+'" r="3" fill="#6aefd1"/></svg>'
}
function draw(){
 const [a,b]=runs.map(t=>t[year-2025])
 $('#year').textContent=year
 $('#timeLabel').textContent=year<cfg.start?'距干预还有 '+(cfg.start-year)+' 年':year===cfg.start?'干预开始':((cfg.pulse?'单年扰动后 ':'干预后 ')+(year-cfg.start)+' 年')
 const t=$('#time');t.value=year;fill(t)
 $('#marker').style.left=(cfg.start-2025)*100/75+'%'
 $('#cards').innerHTML=stats.slice(0,4).map(([k,label,unit,m,d])=>
  '<button class="card">'+label+'<b>'+([a,b][branch][k]*m).toFixed(d)+' <small>'+unit+'</small></b><div class="delta '+(b[k]<a[k]?'gold':'')+'">B 对 A　'+delta(a[k],b[k])+'</div>'+chart(k)+'</button>').join('')
 $$('.card').forEach((el,i)=>el.onclick=()=>metric(i))
 globe.show([a,b][branch],cfg.region,layer)
 detail();if(tab)effects()
}
function effects(){
 const t=year-2025,[a,b]=runs.map(tl=>tl[t])
 const r=cfg.region, name=regions[r].name
 const down=regions.findIndex(d=>d.up===r)
 const diff=(i,k)=>delta(a.rows[i][k],b.rows[i][k])
 const others=regions.map((v,i)=>i).filter(i=>i!==r).sort((i,j)=>Math.abs(b.rows[j].pop-a.rows[j].pop)-Math.abs(b.rows[i].pop-a.rows[i].pop))
 const far=others[0]
 const keys=Object.keys(World.neutral).filter(k=>cfg[k])
 let html='<h3>'+year+' 年 · 干预 B 相对基准 A</h3>'
 if(year<cfg.start||!keys.length)html+='<p>'+(year<cfg.start?'尚未到达干预年份。':'当前没有调整变量。')+'两条时间线一致。</p>'
 else{
   const changes=params.filter(([k])=>keys.includes(k)).map(([k,l])=>l).join('、')
   html+='<p>'+cfg.start+(cfg.pulse?' 年仅当年，':' 年起，')+name+'调整了'+changes+'。以下是同一年两条时间线的差异。</p>'
   if(cfg.pulse)html+='<button class="line" id="pulseReport">查看单年扰动的后续轨迹 ↗</button>'
   if(cfg.forest||cfg.farm)html+=stat(name+' · 森林覆盖',diff(r,'forest'))
   if(cfg.solar)html+=stat(name+' · 排放',diff(r,'emissions'))+stat('全球 · 温升指数',delta(a.heat,b.heat))
   if(cfg.dam)html+=stat(name+' · 可用能源',diff(r,'energy'))+stat(name+' · 外流水量',diff(r,'out'))
   const target=cfg.dam&&down>=0?down:r
   html+=stat(regions[target].name+' · 可用水量',diff(target,'water'))+
    stat(regions[target].name+' · 粮食产量',diff(target,'crop'))+
    stat(regions[target].name+' · 粮食出口',diff(target,'sales'))+
    stat('全球 · 粮价指数',delta(a.price,b.price))+
    stat('全球 · 迁移人数',delta(a.depart,b.depart))
   const shift=(b.rows[far].pop-a.rows[far].pop)*100
   if(Math.abs(shift)>.001)html+='<p>干预区以外，人口差值最大的是 <b>'+regions[far].name+'</b>，比基准'+(shift>0?'多':'少')+Math.abs(shift).toFixed(2)+' 万人。</p>'
   if(cfg.dam&&down<0)html+='<small>此地没有下游地区，引流不会直接影响其他地区水量。</small>'
   html+='<button class="line" id="experiment">对照实验 · 关闭迁移后会怎样？</button>'
 }
 $('#effects').innerHTML=html+'<button class="line" id="back">返回调整变量</button>'
 $('#back').onclick=()=>showTab(0)
 if($('#pulseReport'))$('#pulseReport').onclick=pulseReport
 if($('#experiment'))$('#experiment').onclick=experiment
}
function dialog(title,html){
 pause();$('#heading').textContent=title;$('#body').innerHTML=html;$('dialog').showModal()
}
$('#close').onclick=()=>$('dialog').close()
function pulseReport(){
 const r=cfg.region,t=cfg.start-2025
 const [a,b]=runs.map(run=>run[t].rows[r])
 const m=runs[1].findIndex((f,i)=>(f.rows[r].low>=3)!==(runs[0][i].rows[r].low>=3))
 const note=m<0?'两条路径在当地都没有出现土壤退化开关的分歧。':
  '在 '+(2025+m)+' 年，两条路径首次在当地触发不同的土壤退化状态。水资源指数连续三年低于 0.68 时，每年额外扣除 0.045 的土壤生产力，影响下一季。'
 const changes=params.filter(([k])=>k!=='start'&&cfg[k]).map(([k,l,,,step,u])=>l+' '+cfg[k]+u).join('、')
 const times=[...new Set([t,Math.min(75,t+1),Math.min(75,t+5),Math.min(75,t+16),75])]
 const example=r===5&&cfg.start===2034&&cfg.rain===-1&&Object.keys(World.neutral).every(k=>k==='rain'||cfg[k]===0)
 const sensitivity=[.67,.68,.69].map(threshold=>{
   const [x,y]=World.pair({...cfg,threshold})
   return Math.round((y[Math.min(75,t+16)].pop-x[Math.min(75,t+16)].pop)*1e6).toLocaleString('zh-CN')
 })
 dialog('单年扰动 · '+regions[r].name,'<p>'+cfg.start+' 年，'+changes+'。从下一年起撤销干预，两边保持同样的外部天气冲击。</p>'+
  stat('当年水资源指数（A / B）',a.water.toFixed(4)+' / '+b.water.toFixed(4))+
  stat('连续缺水年数（A / B）',a.low+' 年 / '+b.low+' 年')+
  '<p>'+note+'</p>'+stat('年份','当地粮食产量变化　 /　全球人口差值')+
  times.map(i=>{const [f,g]=runs.map(s=>s[i]);return stat(g.year,delta(f.rows[r].crop,g.rows[r].crop)+'　 /　'+((g.pop-f.pop)*100).toFixed(3)+' 万人')}).join('')+
  '<p>人口差值为 B 减 A。若将人为设定的缺水阈值分别改为 0.67、0.68、0.69，并从头重算，'+(Math.min(75,t+16)+2025)+' 年的人口差值分别为 '+sensitivity.join('、')+' 人。</p>'+
  (example?'<p>在 <a href="results/pulse.csv" download>100 组天气实验</a>中，仅种子 42 在 2034 年出现当地土壤退化状态分歧。2050 年人口差值的绝对值中位数约为 892 人。示例刻意选取了极端情况。</p>':''))
}
function experiment(){
 ablation??=World.pair(cfg,true)
 const t=year-2025
 const effect=(pair,k)=>delta(pair[0][t][k],pair[1][t][k])
 dialog('迁移反馈对照 · '+year,'<p>固定天气和干预方案，把 A、B 两个世界都从 2025 年开始关闭跨区迁移，再重新推演。比较两次实验的干预效应，观察人口流动与其他过程的共同作用。</p>'+
 stat('全球指标','允许迁移　 /　关闭迁移')+
 stats.filter(([k])=>k!=='depart').map(([k,l])=>stat(l,effect(runs,k)+'　 /　'+effect(ablation,k))).join('')+
 '<p>每列是该条件下 B 相对 A 的变化。关闭迁移会改变整个世界的历史，因此列间差异不能直接当作迁移的独立贡献。</p>')
}
function metric(i){
 const [k,l,u,m,d]=stats[i]
 const [a,b]=runs.map(s=>s[year-2025][k])
 dialog(l+' · '+year,chart(k,true)+'<div class="flex"><small>2025</small><small>2100</small></div>'+
 stat('基准 A',(a*m).toFixed(d)+' '+u)+stat('干预 B',(b*m).toFixed(d)+' '+u)+stat('相对变化',delta(a,b))+
 '<p>虚线是基准，绿色实线是干预结果。橙色竖线标记干预起点，圆点标记所选年份。</p>'+
 '<div class="flex">'+stats.map(([k,l],j)=>'<button class="other">'+l.slice(0,2)+'</button>').join('')+'</div>')
 $$('.other').forEach((el,i)=>el.onclick=()=>metric(i))
}
$('#method').onclick=()=>dialog('艾瑞斯星 · 模型说明',
 '<p>这是由 12 个地区组成的虚构世界。选定一个地区和干预年份，系统将两条世界线从 2025 年推演至 2100 年。每年共用一组随机天气，基准 A 不执行新政策，干预 B 按选择持续执行或只改变一年。</p>'+
 '<b>水、电与食物</b><p>引流代表用于发电后未回到下游的净水量。下游失水可能减产，连续三年缺水会加速土壤退化。清洁能源和土地利用影响供能、农业和排放。森林修复力度每增加 1，年覆盖率增量增加 0.06 个百分点。pp 指百分点。</p>'+
 '<b>价格与迁移</b><p>各地按缺口和距离分配余粮。粮价和生计压力影响迁移，人口重新分布会改变下一年的需求。排放推动温升，温升反过来影响雨水和收成。一份粮食表示一人的年需求。</p>'+
 '<b>读图</b><p>橙色标记是干预地区。连线展示当前视野内流量最大的至多 13 条路径，箭头指向接收地。地图是程序生成的示意图。点击下方指标可换看森林、排放和能源等趋势。</p>'+
 '<p>本页是手工设定的机制模型，未使用真实数据训练，也没有证实数学意义上的混沌。校园实验是独立研究。<a href="lab.html">打开校园模型验证 ↗</a></p>')
$('#export').onclick=()=>{
 const fields=Object.keys(runs[0][0].rows[0]), keys=Object.keys(cfg)
 const lines=[['branch','year','regionName',...keys,...fields,'globalHeat'].join(',')]
 runs.forEach((run,j)=>run.forEach(f=>f.rows.forEach((r,i)=>lines.push(
   [j?'B':'A',f.year,regions[i].name,...keys.map(k=>cfg[k]),...fields.map(k=>r[k]),f.heat].join(',')))))
 const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='EarthShift-'+cfg.seed+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),3000)
}
calculate()
