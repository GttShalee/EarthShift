// node world/study.cjs > results/pulse.csv
const W=require('./engine')
console.log('seed,threshold_split_2034,water_A,water_B,pop_delta_2034_people,pop_delta_2050_people,pop_delta_2100_people')
for(let seed=1;seed<=100;seed++){
 const [a,b]=W.pair({...W.defaults,region:5,start:2034,dam:0,rain:-1,pulse:true,seed})
 const x=a[9].rows[5],y=b[9].rows[5]
 console.log([seed,Number((x.low>=3)!==(y.low>=3)),x.water,y.water,
   ...[9,25,75].map(t=>Math.round((b[t].pop-a[t].pop)*1e6))].join(','))
}
