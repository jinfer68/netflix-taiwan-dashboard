// 核對「由單片逐週資料拼回某一週排行」：最近 12 週要跟 boxoffice_weekly.json 現成的 weeks 完全一樣；不連線。
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.resolve(__dirname,'..'),ts=require('module').createRequire(path.join(root,'package.json'))('typescript');
const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/data/boxWeek.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const env={exports:{},Date,Object,String,Math};vm.runInNewContext(code,env);
const load=n=>JSON.parse(fs.readFileSync(path.join(root,'public/data',n+'.json'),'utf8'));
const box=load('boxoffice_weekly'),films=load('boxoffice_films'),{buildWeek}=env.exports;
const weeks=Array.isArray(box.weeks)?box.weeks:Object.values(box.weeks);
const F=['rank','name','amount','tickets','theaters','week_no','cum_amount','prev_amount','prev_theaters'];
let rows=0,diff=[];
for(const w of weeks){const b=buildWeek(w.week_start,box,films);assert(b,w.week_start);
 for(const k of ['total','prev_total','ly_total','films'])if((b[k]??null)!==(w[k]??null))diff.push([w.week_start,k,b[k],w[k]]);
 for(const e of w.top){const g=b.top.find(t=>t.rank===e.rank);rows++;if(!g){diff.push([w.week_start,e.rank,'缺']);continue}
  for(const k of F)if((g[k]??null)!==(e[k]??null))diff.push([w.week_start,e.rank,e.name,k,g[k],e[k]])}}
if(diff.length){console.error(diff.slice(0,20));console.error('共 '+diff.length+' 處不同');process.exit(1)}
const S=box.series;for(const w of weeks){const i=S.week.indexOf(w.week_start);assert.equal(S.top1[i],w.top[0].name);assert.equal(S.top1_amount[i],w.top[0].amount)}
assert(S.total.every((t,i)=>t>=S.top1_amount[i]));   // 合計不會小於冠軍片
assert.equal(buildWeek('2030-01-07',box,films),null);
console.log(`PASS ${weeks.length} 週、${rows} 列：拼回的排行與現成資料一致；沒有的週回傳空值`);
