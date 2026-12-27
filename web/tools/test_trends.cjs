// 離線渲染產地趨勢，驗證選單數量、圖表分組與完整 CSV；不連線。
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.resolve(__dirname,'..'),req=require('module').createRequire(path.join(root,'package.json'));
const ts=req('typescript'),React=req('react'),{renderToStaticMarkup}=req('react-dom/server');
const file=path.join(root,'src/pages/Trends.tsx');
const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText;
for(const [selected,available] of [[5,20],[8,20],[12,20],[20,20],[20,7]]){
 const count=Math.min(selected,available),charts=[],csv=[];
 const entries=Object.fromEntries(Array.from({length:available},(_,i)=>['country'+i,{slots:[available-i,available-i],titles:[1,1],score:[1,1]}]));
 const level={keys:['2025','2026'],days:[365,365],tv:{slots:[400,400],dims:{origin:entries,group:entries},top:[[],[]]}};
 const children=p=>React.createElement(React.Fragment,null,p.children);
 const mocks={
 '../data/load':{useData:()=>({data:{daily:{},titles:[]},error:null})},
 '../data/filters':{FILTER_NOTE:'',filterLabel:()=>'',trendLevel:()=>level},
 '../components/ReleaseFilters':{useReleaseFilter:()=>[{orig:'',excl:'',rel:''},null]},
 '../data/types':{TREND_DIMS:['origin']},
 '../data/select':{originName:x=>x,pct:()=>'',titleName:()=>''},
 '../data/design':{byGroupOrder:()=>0,groupColor:()=>undefined,groupLabel:x=>x},
 '../components/ui':{useCat:()=>['tv'],CatToggle:()=>null,PageHead:children,Select:()=>null,Status:()=>null,TitleLink:()=>null,Tabs:({tabs})=>React.createElement(React.Fragment,null,...tabs.map(t=>t.content))},
 '../components/charts':{LineChart:p=>{charts.push(p);return null},DownloadCsv:p=>{csv.push(p);return null},linesToRows:(x,l)=>x.map(v=>[v,...l.map(()=>0)]),pctFmt:String},
 '../data/calc':{seasonality:()=>Array(12).fill(.1),shareSeries:()=>[.1,.2]},
 '../router':{href:()=>'#',useQueryParam:(k,d)=>[k==='top'?String(selected):k==='dim'?'origin':d,()=>{}]},
 '../components/ShareBar':{ShareBar:()=>null},
 './Genres':{GenresPart:()=>null},'./Overseas':{OverseasPart:()=>null}
 };
 const env={exports:{},require:n=>Object.prototype.hasOwnProperty.call(mocks,n)?mocks[n]:req(n)};
 vm.runInNewContext(code,env);renderToStaticMarkup(React.createElement(env.exports.default));
 const groups=Math.ceil(count/8);assert.equal(charts.length,groups*2);
 for(const list of [charts.slice(0,groups),charts.slice(groups)]){
  assert.equal(list.reduce((n,c)=>n+c.lines.length,0),count);assert(list.every(c=>c.lines.length<=8));
  assert.equal(new Set(list.flatMap(c=>c.lines.map(l=>l.key))).size,count);
  assert(list.every(c=>c.max===list[0].max));
 }
 assert.equal(csv.length,2);for(const c of csv){assert.equal(c.header.length,count+1);assert(c.rows.every(r=>r.length===count+1));}
 console.log(`PASS 前 ${selected} 名／${available} 類：兩種圖各 ${groups} 組、完整 ${count} 條、共用刻度、CSV 完整`);
}
