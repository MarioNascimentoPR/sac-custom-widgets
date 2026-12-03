/* G&A Explorer 1.0.6 — Yuri Souza.
   Scope follows the selected indicator and the rows delivered by SAC.
   Reference: Executive Budget Engine, evo-ga-table-drilldown.js, sourceFacts. */
(function(){
"use strict";
const F={group:"Grupo de conta",account:"Conta",costCenter:"Centro de custo",supplier:"Fornecedor",history:"Histórico"},K=["group","account","costCenter","supplier"],GROUPABLE=[...K,"history"],ALL=[...GROUPABLE,"document","lineItem"];
const D={group:"g4_O",account:"Conta",costCenter:"Centro de Custo",supplier:"Fornecedor",history:"Item Texto",document:"",lineItem:"",period:"",scenario:"",measureDimension:"",sourceAccount:"",valueAlias:"",measureToken:"",actualMember:"",budgetMember:"",compareMode:"months",rankSize:8,bridgeDrivers:6,showVariationShare:false,movingAverageWindow:3,chartTopN:5,materialityMinValue:"",materialityMinPercent:"",materialityMode:"and",scale:"unit",decimals:2,invertSign:false,deltaPolarity:"neutral",currencyLabel:"BRL",autoAccountDetail:true,gaCostCenters:""};
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9@]/g,"");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bool=v=>v===true||v==="true";
function config(v){if(typeof v==="string"){try{v=JSON.parse(v||"{}");}catch(_){throw Error("Configuração JSON inválida.");}}return{...D,...(v&&typeof v==="object"&&!Array.isArray(v)?v:{}),compareMode:v?.compareMode==="budget"?"budget":"months",rankSize:positiveInt(v?.rankSize,8),bridgeDrivers:positiveInt(v?.bridgeDrivers,6),showVariationShare:bool(v?.showVariationShare),movingAverageWindow:positiveInt(v?.movingAverageWindow,3),chartTopN:positiveInt(v?.chartTopN,5),materialityMinValue:thresholdValue(v?.materialityMinValue)??"",materialityMinPercent:thresholdValue(v?.materialityMinPercent)??"",materialityMode:v?.materialityMode==="or"?"or":"and",scale:"unit",decimals:2};}
function numeric(v,d=0){
 if(d>4||v==null||typeof v==="boolean")return null;if(typeof v==="number")return Number.isFinite(v)?v:null;
 if(typeof v==="object"){for(const k of ["raw","rawValue","value"])if(Object.prototype.hasOwnProperty.call(v,k))return numeric(v[k],d+1);return null;}
 if(typeof v!=="string"||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v.trim()))return null;const n=Number(v);return Number.isFinite(n)?n:null;
}
function isAll(v){const s=String(v??"").trim().toLowerCase();return["(all)","all","@all","@allmembers","@total","@totals","__all__","__total__"].includes(s)||/(?:^|[.&])\[(?:\(all\)|all|@all)\]$/.test(s);}
function member(c){
 if(c==null)return{id:"",label:"Sem informação",all:false};
 if(typeof c!=="object"){const s=String(c);return{id:s,label:s||"Sem informação",all:isAll(s)};}
 const id=String(c.id??c.key??c.memberId??c.value??c.label??c.description??""),label=String(c.label??c.description??c.formatted??id)||"Sem informação";
 return{id,label,all:c.isAll===true||c.isTotal===true||isAll(id)||/^\(all\)$/i.test(label.trim())};
}
function period(c){
 const vals=c&&typeof c==="object"?[c.id,c.key,c.value,c.label,c.description]:[c];
 const months={JAN:1,JANEIRO:1,JANUARY:1,FEV:2,FEVEREIRO:2,FEB:2,FEBRUARY:2,MAR:3,MARCO:3,MARCH:3,ABR:4,ABRIL:4,APR:4,APRIL:4,MAI:5,MAIO:5,MAY:5,JUN:6,JUNHO:6,JUNE:6,JUL:7,JULHO:7,JULY:7,AGO:8,AGOSTO:8,AUG:8,AUGUST:8,SET:9,SETEMBRO:9,SEP:9,SEPTEMBER:9,OUT:10,OUTUBRO:10,OCT:10,OCTOBER:10,NOV:11,NOVEMBRO:11,NOVEMBER:11,DEZ:12,DEZEMBRO:12,DEC:12,DECEMBER:12};
 for(const v of vals){if(v==null)continue;const s=String(v).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();let y,m,a=s.match(/(?:^|[^0-9])((?:19|20|21)\d{2})[./-]?(0[1-9]|1[0-2])(?:[./-]?\d{2})?(?:$|[^0-9])/);
  if(a){y=+a[1];m=+a[2];}else if((a=s.match(/^(?:\d{1,2}[/-])?(0?[1-9]|1[0-2])[/-]((?:19|20|21)\d{2})$/))){y=+a[2];m=+a[1];}else{const yy=s.match(/(?:19|20|21)\d{2}/),mm=s.match(/[A-Z]+/g)?.find(t=>months[t]);if(yy&&mm){y=+yy[0];m=months[mm];}}
  if(y&&m)return y+"-"+String(m).padStart(2,"0");
 }return null;
}
function rowsOf(b){if(Array.isArray(b))return b;const q=[b],seen=new Set();while(q.length){const x=q.shift();if(!x||typeof x!=="object"||seen.has(x))continue;seen.add(x);
 for(const k of ["data","rows","resultSet","resultset","values"])if(Array.isArray(x[k])&&(!x[k].length||(x[k][0]&&typeof x[k][0]==="object"&&!Array.isArray(x[k][0]))))return x[k];
 for(const k of ["data","payload","response","binding"])if(x[k]&&typeof x[k]==="object")q.push(x[k]);
 }return[];}
function ccKey(v){const s=String(v??"").trim(),a=s.match(/&\[([^\]]+)\]$/);return(a?a[1]:s).toUpperCase();}
function ccList(v){return[...new Set((Array.isArray(v)?v:String(v??"").split(/[,;\s]+/)).map(v=>String(v).trim()).filter(Boolean))];}
function dedupeTotals(records){
 const mask=r=>K.reduce((n,k,i)=>n|(r[k].all?1<<i:0),0),tagged=records.map(r=>({r,m:mask(r)})),masks=[...new Set(tagged.map(x=>x.m))].filter(Boolean),remove=new Set();
 for(const mask of masks){const sig=r=>JSON.stringify([recordRole(r),r.scenario??"",r.period,...K.filter((k,i)=>!(mask&(1<<i))).map(k=>r[k].id)]);
  const details=new Set(tagged.filter(x=>x.m!==mask&&(x.m&mask)===x.m).map(x=>sig(x.r)));
  for(const x of tagged)if(x.m===mask&&details.has(sig(x.r)))remove.add(x.r);
 }
 // History is now groupable: remove its explicit aggregate only when matching
 // detail exists in the same version, period and other coordinates.
 const historySignature=r=>JSON.stringify([recordRole(r),r.scenario??"",r.period,...K.map(k=>r[k].id),r.document?.id??"",r.lineItem?.id??""]);
 const historyDetails=new Set(records.filter(r=>!remove.has(r)&&r.history&&!r.history.all).map(historySignature));
 for(const r of records)if(r.history?.all&&historyDetails.has(historySignature(r)))remove.add(r);
 return{records:records.filter(r=>!remove.has(r)),suppressed:remove.size};
}
function build(binding,input){
 const cfg=config(input),raw=rowsOf(binding),meta=binding?.metadata||{},dm=meta.dimensions||{},am=meta.mainStructureMembers||{};
 if(!raw.length)return{cfg,records:[],periods:[],aliases:{},dimIds:{},available:[],skipped:0,suppressed:0};
 const feed=k=>Array.isArray(meta.feeds?.[k]?.values)?meta.feeds[k].values.map(String):[],da=feed("dimensions"),cols=[...new Set([...da,...Object.keys(dm),...Object.keys(raw[0])])],names=a=>[a,dm[a]?.id,dm[a]?.label,dm[a]?.description].filter(Boolean);
 function resolve(value,hints=[],required=false){
  const found=value?(cols.includes(value)?[value]:cols.filter(a=>names(a).some(t=>norm(t)===norm(value)))):cols.filter(a=>names(a).some(t=>hints.includes(norm(t))));
  if(found.length>1)throw Error("Campo ambíguo: "+(value||hints[0])+". Informe o alias exato.");
  if(value&&!found.length)throw Error("Campo ausente do binding: "+value+". Inclua a dimensão no construtor SAC.");
  if(required&&!found.length)throw Error("Configure a dimensão de data mensal.");return found[0]||"";
 }
 function optionalResolve(value,hints){if(value&&!cols.some(a=>a===value||names(a).some(t=>norm(t)===norm(value))))return"";return resolve(value,hints);}
 const aliases={group:resolve(cfg.group,["G4O"]),account:resolve(cfg.account,["CONTA"]),costCenter:resolve(cfg.costCenter,["CENTRODECUSTO","CENTROCUSTO","COSTCENTER"]),supplier:resolve(cfg.supplier,["FORNECEDOR"]),history:optionalResolve(cfg.history,["ITEMTEXTO"]),document:resolve(cfg.document),lineItem:resolve(cfg.lineItem),period:resolve(cfg.period,["DATA","DATE","PERIODO","PERIOD","TIME","CALMONTH"],true),scenario:resolve(cfg.scenario,["VERSAO","VERSION","SCENARIO","CENARIO","CATEGORY"]),measureDimension:resolve(cfg.measureDimension,["@MEASUREDIMENSION","MEASURE","MEASURES","MEDIDA","MEDIDAS"])};
 const dimIds=Object.fromEntries(Object.entries(aliases).map(([k,a])=>[k,a?String(dm[a]?.id||a):""]));
 let accounts=feed("accounts");if(!accounts.length)accounts=Object.keys(am);
 if(cfg.sourceAccount)accounts=accounts.includes(cfg.sourceAccount)?[cfg.sourceAccount]:accounts.filter(a=>[a,am[a]?.id,am[a]?.label,am[a]?.description].some(v=>norm(v)===norm(cfg.sourceAccount)));
 if(accounts.length>1||(!cfg.valueAlias&&accounts.length!==1)||(cfg.sourceAccount&&!accounts.length))throw Error("Selecione apenas a conta/indicador G&A do modelo em Origem do valor.");
 const source=accounts[0]||"",valueAlias=cfg.valueAlias?resolve(cfg.valueAlias):"",wide=source&&raw.some(r=>numeric(r[source])!==null),ma=feed("measures").filter(a=>a!==source),excluded=new Set([...da,...Object.values(aliases),...accounts]);
 function select(alias,value,kind,rows=raw){
  if(!alias){if(value)throw Error("Configure a dimensão de "+kind+".");return"";}
  const list=[...new Map(rows.map(r=>{const m=member(r[alias]);return[m.id,m];})).values()];
  if(value){const exact=list.filter(m=>m.id===value),hits=exact.length?exact:list.filter(m=>norm(m.id)===norm(value)||norm(m.label)===norm(value));if(hits.length!==1)throw Error("Membro de "+kind+" ausente ou ambíguo: "+value);return hits[0].id;}
  if(list.length===1)return list[0].id;
  if(kind==="versão"){const hits=list.filter(m=>["ACT","ACTUAL","REAL","REALIZADO"].includes(norm(m.id))||["ACT","ACTUAL","REAL","REALIZADO"].includes(norm(m.label)));if(hits.length===1)return hits[0].id;}
  throw Error("Selecione um único membro de "+kind+" no painel de configuração.");
 }
 const scenario=select(aliases.scenario,cfg.actualMember,"versão");
 const actualRows=raw.filter(r=>!aliases.scenario||member(r[aliases.scenario]).id===scenario);
 const measure=select(aliases.measureDimension,cfg.measureToken,"medida",actualRows);
 let budgetScenario="",budgetError="";
 if(cfg.budgetMember){
  if(!aliases.scenario)budgetError="Membro de versão Orçado ausente do binding";
  else{
   const members=[...new Map(raw.map(r=>{const m=member(r[aliases.scenario]);return[m.id,m];})).values()];
   const exact=members.filter(m=>m.id===cfg.budgetMember);
   const hits=exact.length?exact:members.filter(m=>norm(m.id)===norm(cfg.budgetMember)||norm(m.label)===norm(cfg.budgetMember));
   if(!hits.length)budgetError="Membro de versão Orçado ausente do binding";
   else if(hits.length>1)budgetError="Membro de versão Orçado ambíguo no binding";
   else if(hits[0].id===scenario)budgetError="Realizado e Orçado devem ser membros de versão diferentes";
   else budgetScenario=hits[0].id;
  }
 }
 const selected=raw.filter(r=>!aliases.scenario||member(r[aliases.scenario]).id===scenario||(budgetScenario&&member(r[aliases.scenario]).id===budgetScenario));
 const records=[];let skipped=0;
 for(let index=0;index<selected.length;index++){const r=selected[index];if(aliases.measureDimension&&member(r[aliases.measureDimension]).id!==measure)continue;const p=period(r[aliases.period]);if(!p){skipped++;continue;}let value;
  if(valueAlias){if(source&&!wide&&![source,String(am[source]?.id||source)].includes(member(r[source]).id))continue;value=numeric(r[valueAlias]);}
  else if(wide)value=numeric(r[source]);
  else{if(![source,String(am[source]?.id||source)].includes(member(r[source]).id))continue;const candidates=ma.length?ma:Object.keys(r).filter(k=>!excluded.has(k)&&!k.endsWith("_id")&&(typeof r[k]==="number"||(r[k]&&typeof r[k]==="object"&&("raw"in r[k]||"rawValue"in r[k]||"value"in r[k]))));const vals=candidates.map(k=>numeric(r[k])).filter(v=>v!==null);if(vals.length>1)throw Error("Há vários valores numéricos: configure o alias do valor bruto.");value=vals[0]??null;}
  if(value===null){skipped++;continue;}const origin=aliases.scenario?member(r[aliases.scenario]).id:scenario;const row={period:p,value,index,scenario:origin,scenarioRole:budgetScenario&&origin===budgetScenario?"budget":"actual"};for(const k of ALL)row[k]=aliases[k]?member(r[aliases[k]]):{id:"",label:"Sem informação",all:false};records.push(row);
 }
 const clean=dedupeTotals(records),allowed=ccList(cfg.gaCostCenters),allow=new Set(allowed.map(ccKey));
 // By default scope is the selected G&A indicator delivered by SAC. No member
 // catalogue, guessed cost-centre prefixes or compulsory manual lists are used.
 const scoped=allowed.length?clean.records.filter(r=>!r.costCenter.all&&allow.has(ccKey(r.costCenter.id))):clean.records;
 const activeCenters=new Set(scoped.filter(r=>!r.costCenter.all&&r.value!==0).map(r=>r.costCenter.id));
 const visibleRecords=scoped.filter(r=>r.costCenter.all||activeCenters.has(r.costCenter.id));
 return{cfg,records:visibleRecords,periods:[...new Set(scoped.map(r=>r.period))].sort(),aliases,dimIds,available:GROUPABLE.filter(k=>aliases[k]),sourceLabel:String(am[source]?.description||am[source]?.label||source||valueAlias),scenario,budgetScenario,budgetConfigured:Boolean(cfg.budgetMember),hasBudget:Boolean(budgetScenario),budgetError,actualPeriods:[...new Set(scoped.filter(r=>recordRole(r)==="actual").map(r=>r.period))].sort(),budgetPeriods:[...new Set(scoped.filter(r=>recordRole(r)==="budget").map(r=>r.period))].sort(),measure,skipped,suppressed:clean.suppressed,manualScope:allowed.length>0};
}
/* Cache validation inspects JSON transport data, including in-place mutations.
   Unsupported/custom payloads bypass caching and retain the original build path. */
function buildSnapshot(binding,input){
 const root={binding,configuration:input??null},pending=[root],seen=new Set();
 try{
  while(pending.length){
   const value=pending.pop(),type=typeof value;
   if(value===undefined||["function","symbol","bigint"].includes(type)||type==="number"&&(!Number.isFinite(value)||Object.is(value,-0)))return null;
   if(value===null||type!=="object"||seen.has(value))continue;
   seen.add(value);
   const proto=Object.getPrototypeOf(value),array=Array.isArray(value),keys=Object.getOwnPropertyNames(value);
   if(array?proto!==Array.prototype||keys.length!==value.length+1:proto!==Object.prototype&&proto!==null)return null;
   if(Object.getOwnPropertySymbols(value).length)return null;
   if(proto&&Object.getOwnPropertyDescriptor(proto,"toJSON"))return null;
   for(const key of keys){
    if(array&&key==="length")continue;
    const descriptor=Object.getOwnPropertyDescriptor(value,key);
    if(!descriptor.enumerable||!("value"in descriptor))return null;
    pending.push(descriptor.value);
   }
  }
  return JSON.stringify(root);
 }catch(_){return null;}
}
function createBuildCache(builder=build){
 let entry=null;
 const stats={hits:0,misses:0,builds:0,bypasses:0};
 return{
  get(binding,input){
   const signature=buildSnapshot(binding,input);
   if(signature!==null&&entry&&entry.binding===binding&&entry.signature===signature){stats.hits++;return entry.model;}
   entry=null;stats.misses++;if(signature===null)stats.bypasses++;
   stats.builds++;const model=builder(binding,input);
   if(signature!==null)entry={binding,signature,model};
   return model;
  },
  clear(){entry=null;},
  stats
 };
}

function selectionIds(value){return[...new Set((Array.isArray(value)?value:value==null?[]:[value]).filter(v=>v!=null).map(String))];}
function filter(records,filters=[],query=""){
 const q=norm(query),tests=filters.map(f=>({field:f.field,ids:new Set(selectionIds(f.ids??f.id))})).filter(f=>f.ids.size);
 return records.filter(r=>tests.every(f=>f.ids.has(r[f.field]?.id)&&!r[f.field]?.all)&&(!q||ALL.some(k=>norm(r[k]?.id).includes(q)||norm(r[k]?.label).includes(q))));
}
function choices(records,k,filters=[],path=[],query=""){
 // Options come only from booked movements of the selected indicator and the
 // active context; zero-only members supplied by an unbooked result are omitted.
 const eligible=filter(records,[...filters,...path].filter(f=>f.field!==k),query).filter(r=>!r[k].all&&r.value!==0);
 return[...new Map(eligible.map(r=>[r[k].id,r[k]])).values()].sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
}
function aggregate(records,k,periods){
 const map=new Map();
 for(const r of records){const m=r[k];if(!m||m.all)continue;
  if(!map.has(m.id))map.set(m.id,{id:m.id,label:m.label,dimension:k,months:new Map(),budgetMonths:new Map(),records:[]});
  const g=map.get(m.id),months=recordRole(r)==="budget"?g.budgetMonths:g.months;
  months.set(r.period,(months.get(r.period)||0)+r.value);g.records.push(r);
 }
 return[...map.values()].map(g=>({...g,total:sumPeriods(g.months,periods)}));
}
function compare(a,b){
 if(!Number.isFinite(a)||!Number.isFinite(b))return{a:Number.isFinite(a)?a:null,b:Number.isFinite(b)?b:null,delta:null,pct:null,status:!Number.isFinite(a)&&!Number.isFinite(b)?"Sem dados de comparação":!Number.isFinite(a)?"Sem base de comparação":"Sem dado na análise"};
 return{a,b,delta:b-a,pct:a===0?null:(b-a)/Math.abs(a)*100,status:a===0?(b===0?"Sem movimento":"Base zero"):b===0?"Zerado":""};
}
function recordRole(r){return r?.scenarioRole==="budget"?"budget":"actual";}
function scenarioSeries(records){
 const out={months:new Map(),budgetMonths:new Map()};
 for(const r of records){const map=recordRole(r)==="budget"?out.budgetMonths:out.months;map.set(r.period,(map.get(r.period)||0)+r.value);}
 return out;
}
function periodValue(map,p){return map?.has(p)?map.get(p):null;}
function sumPeriods(map,periods){let sum=0,count=0;for(const p of periods){if(map?.has(p)){sum+=map.get(p);count++;}}return count?sum:null;}
function activeMode(cfg){return cfg.compareMode==="budget"&&Boolean(cfg.budgetMember)?"budget":"months";}
function comparisonFor(node,state,cfg){
 return activeMode(cfg)==="budget"?compare(periodValue(node.budgetMonths,state.b),periodValue(node.months,state.b)):compare(periodValue(node.months,state.a),periodValue(node.months,state.b));
}
function ytd(map,basePeriod){
 const parsed=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(basePeriod||"");
 if(!parsed)return{value:null,presentCount:0,missingCount:0,missingPeriods:[],expectedPeriods:[],complete:false};
 const expectedPeriods=Array.from({length:Number(parsed[2])},(_,i)=>parsed[1]+"-"+String(i+1).padStart(2,"0"));
 const missingPeriods=expectedPeriods.filter(p=>!map?.has(p)),presentCount=expectedPeriods.length-missingPeriods.length;
 return{value:sumPeriods(map,expectedPeriods),presentCount,missingCount:missingPeriods.length,missingPeriods,expectedPeriods,complete:missingPeriods.length===0};
}
function contextMetrics(node,periods,state,cfg){
 const actual=ytd(node.months,state.b),budget=ytd(node.budgetMonths,state.b);
 const previousPeriod=state.b?String(Number(state.b.slice(0,4))-1)+state.b.slice(4):"";
 const previous=ytd(node.months,previousPeriod),reference=cfg.budgetMember?budget:previous;
 return{comparison:comparisonFor(node,state,cfg),total:sumPeriods(node.months,periods),ytdActual:actual,ytdBudget:budget,ytdPrevious:previous,ytdComparison:compare(reference.value,actual.value)};
}
function ytdNote(result){return result.missingCount?(result.missingCount===1?"YTD com 1 mês sem registro":"YTD com "+result.missingCount+" meses sem registro"):"";}

function positiveInt(value,fallback){const n=Number(value);return Number.isSafeInteger(n)&&n>0?n:fallback;}
function displayedDelta(delta,cfg){return Number.isFinite(delta)?delta*(bool(cfg.invertSign)?-1:1):null;}
function expenseDirection(delta,cfg){
 const value=displayedDelta(delta,cfg);
 if(value===null)return"unavailable";if(value===0)return"neutral";
 const adverse=cfg.deltaPolarity==="higher_better"?value<0:value>0;
 return adverse?"increase":"reduction";
}
function variationShare(delta,totalDelta){
 if(!Number.isFinite(totalDelta))return{value:null,status:"Variação total indisponível"};
 if(totalDelta===0)return{value:null,status:"Variação total nula"};
 if(!Number.isFinite(delta))return{value:null,status:"Variação do item indisponível"};
 const value=delta/totalDelta*100;
 return Number.isFinite(value)?{value,status:""}:{value:null,status:"Percentual fora do intervalo numérico"};
}
function rankVariation(items,totalDelta,state,cfg){
 const entries=items.map(item=>{const c=comparisonFor(item,state,cfg);return{item,delta:c.delta,direction:expenseDirection(c.delta,cfg),share:variationShare(c.delta,totalDelta)};})
  .filter(x=>Number.isFinite(x.delta)&&x.delta!==0).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.item.label.localeCompare(b.item.label,"pt-BR"));
 const limit=positiveInt(cfg.rankSize,8),maximum=entries.reduce((max,x)=>Math.max(max,Math.abs(x.delta)),0);
 return{increases:entries.filter(x=>x.direction==="increase").slice(0,limit),reductions:entries.filter(x=>x.direction==="reduction").slice(0,limit),maximum,totalDelta,status:variationShare(0,totalDelta).status};
}
function variationBridge(items,totalNode,state,cfg,eligibleItems=items){
 const comparison=comparisonFor(totalNode,state,cfg);
 const entries=items.map(item=>{const c=comparisonFor(item,state,cfg);return{item,delta:c.delta,direction:expenseDirection(c.delta,cfg),share:variationShare(c.delta,comparison.delta)};});
 const incompleteCount=entries.filter(x=>!Number.isFinite(x.delta)).length;
 const comparable=entries.filter(x=>Number.isFinite(x.delta)).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.item.label.localeCompare(b.item.label,"pt-BR"));
 const eligible=new Set(eligibleItems.map(x=>x.id));
 const drivers=comparable.filter(x=>x.delta!==0&&eligible.has(x.item.id)).slice(0,positiveInt(cfg.bridgeDrivers,6));
 const selected=new Set(drivers),remaining=comparable.filter(x=>!selected.has(x));
 const others=remaining.reduce((sum,x)=>sum+x.delta,0);
 if(!Number.isFinite(comparison.a)||!Number.isFinite(comparison.b))return{available:false,comparison,drivers,remaining,others,incompleteCount,difference:null,closed:false,segments:[]};
 let running=comparison.a;
 const segments=[{kind:"base",label:activeMode(cfg)==="budget"?"Orçado":"Mês de referência",start:0,end:comparison.a,value:comparison.a,direction:"total",share:{value:null,status:"Total inicial"}}];
 for(const entry of drivers){const start=running;running+=entry.delta;segments.push({...entry,kind:"driver",label:entry.item.label,start,end:running,value:entry.delta});}
 const start=running;running+=others;
 segments.push({kind:"others",label:"Outros",start,end:running,value:others,direction:expenseDirection(others,cfg),share:variationShare(others,comparison.delta)});
 const difference=comparison.b-running;
 segments.push({kind:"final",label:activeMode(cfg)==="budget"?"Realizado":"Mês de análise",start:0,end:comparison.b,value:comparison.b,direction:"total",share:{value:null,status:"Total final"}});
 return{available:true,comparison,drivers,remaining,others,incompleteCount,difference,closed:difference===0,segments,explainedDelta:comparable.reduce((sum,x)=>sum+x.delta,0)};
}

function thresholdValue(value){
 if(value==null||String(value).trim()==="")return null;
 const number=Number(value);if(!Number.isFinite(number)||number<0)throw Error("Materialidade deve ser um número não negativo.");
 return number;
}
function materialityFor(item,state,cfg){
 const c=comparisonFor(item,state,cfg),valueLimit=thresholdValue(cfg.materialityMinValue),pctLimit=thresholdValue(cfg.materialityMinPercent);
 const baseZero=c.a===0&&Number.isFinite(c.b),tests=[];
 if(!Number.isFinite(c.delta))return{visible:true,baseZero,comparison:c,status:c.status};
 if(valueLimit!==null)tests.push(Math.abs(c.delta)>=valueLimit);
 // Base zero has no percentage denominator: only the value criterion applies.
 if(pctLimit!==null&&Number.isFinite(c.pct))tests.push(Math.abs(c.pct)>=pctLimit);
 const visible=!tests.length||(cfg.materialityMode==="or"?tests.some(Boolean):tests.every(Boolean));
 return{visible,baseZero,comparison:c,status:baseZero?"Base zero":""};
}
function applyMateriality(items,state,cfg){
 const visible=[],hidden=[];for(const item of items)(materialityFor(item,state,cfg).visible?visible:hidden).push(item);
 return{visible,hidden,hiddenCount:hidden.length,hiddenDelta:hidden.reduce((sum,item)=>sum+(comparisonFor(item,state,cfg).delta??0),0)};
}
function monthsWithMovement(node,periods){
 if(Array.isArray(node.records)&&node.records.length)return new Set(node.records.filter(r=>periods.includes(r.period)&&recordRole(r)==="actual"&&r.value!==0).map(r=>r.period)).size;
 return periods.filter(p=>{const value=periodValue(node.months,p);return value!==null&&value!==0;}).length;
}
function monthShift(p,offset){
 const match=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(p||"");if(!match)return"";
 const number=Number(match[1])*12+Number(match[2])-1+offset,year=Math.floor(number/12),month=((number%12)+12)%12+1;
 return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0");
}
function monthRange(from,to){
 if(!monthShift(from,0)||!monthShift(to,0)||from>to)return[];
 const result=[];for(let p=from;p<=to;p=monthShift(p,1))result.push(p);return result;
}
function movingAverage(map,periods,window=3){
 const size=positiveInt(window,3);
 return periods.map(p=>{const first=monthShift(p,1-size),available=[...map.keys()].filter(month=>month>=first&&month<=p),sum=available.reduce((total,x)=>total+map.get(x),0);
  return{period:p,value:map.has(p)&&available.length?sum/available.length:null,usedCount:available.length,window:size,missingCount:size-available.length};
 });
}
function ytdComparisonSeries(map,analysisPeriod){
 const periods=monthRange(analysisPeriod?.slice(0,4)+"-01",analysisPeriod);
 return periods.map(p=>{const previousPeriod=monthShift(p,-12),current=ytd(map,p),previous=ytd(map,previousPeriod);
  return{period:p,previousPeriod,current:{...current,value:map.has(p)?current.value:null},previous:{...previous,value:map.has(previousPeriod)?previous.value:null}};
 });
}
function stackedSeries(records,dimension,periods,topN=5){
 const actual=records.filter(r=>recordRole(r)==="actual"),total=scenarioSeries(actual).months,groups=aggregate(actual,dimension,periods).filter(g=>periods.some(p=>g.months.has(p)));
 groups.sort((a,b)=>periods.reduce((sum,p)=>sum+Math.abs(periodValue(b.months,p)??0)-Math.abs(periodValue(a.months,p)??0),0)||a.label.localeCompare(b.label,"pt-BR"));
 const top=groups.slice(0,positiveInt(topN,5));
 const series=[...top.map((g,i)=>({id:g.id,label:g.label,index:i+1,months:g.months,other:false})),{id:null,label:"Outros",index:top.length+1,other:true,months:new Map()}];
 const months=periods.map(p=>{
  const value=periodValue(total,p),parts=top.map((g,i)=>({id:g.id,label:g.label,index:i+1,value:value===null?null:periodValue(g.months,p)}));
  const represented=parts.reduce((sum,x)=>sum+(x.value??0),0),other=value===null?null:value-represented;
  if(other!==null)series[series.length-1].months.set(p,other);
  parts.push({id:null,label:"Outros",index:top.length+1,value:other});
  return{period:p,total:value,parts};
 });
 return{series,months};
}
function evolutionData(records,node,dimension,periods,state,cfg,view="monthly"){
 if(view==="ytd"){const rows=ytdComparisonSeries(node.months,state.b);return{view,periods:rows.map(x=>x.period),rows};}
 const timeline=monthRange(periods[0],periods.at(-1));
 if(view==="dimension")return{view,periods:timeline,...stackedSeries(records,dimension,timeline,cfg.chartTopN)};
 return{view:"monthly",periods:timeline,rows:timeline.map(p=>({period:p,actual:periodValue(node.months,p),budget:periodValue(node.budgetMonths,p)})),average:movingAverage(node.months,timeline,cfg.movingAverageWindow)};
}
function abbreviatedMoney(value){
 if(!Number.isFinite(value))return"—";
 const abs=Math.abs(value),[divisor,suffix]=abs>=1e9?[1e9," bi"]:abs>=1e6?[1e6," mi"]:abs>=1e3?[1e3," mil"]:[1,""];
 return"R$ "+(divisor===1?money(value): (value/divisor).toLocaleString("pt-BR",{maximumFractionDigits:1}).replace(/\./g," "))+suffix;
}

function tableColumns(periods,state,cfg,label=p=>p){
 const budget=activeMode(cfg)==="budget";
 const columns=periods.map(p=>({key:"month:"+p,label:label(p),kind:"money",period:p}));
 columns.push({key:"total",label:"Total exibido",kind:"money"},{key:"base",label:(budget?"Orçado ":"Ref. ")+label(budget?state.b:state.a),kind:"money"},{key:"analysis",label:(budget?"Realizado ":"Análise ")+label(state.b),kind:"money"},{key:"delta",label:"Δ absoluto",kind:"money"},{key:"pct",label:"Δ %",kind:"percent"},{key:"ytdActual",label:"YTD",kind:"money"});
 if(bool(cfg.showVariationShare))columns.splice(periods.length+5,0,{key:"share",label:"% da variação",kind:"share"});
 if(cfg.budgetMember)columns.push({key:"ytdBudget",label:"YTD Orçado",kind:"money"},{key:"ytdDelta",label:"Δ YTD",kind:"money"});
 if(state.dimension==="history"||state.next==="history")columns.push({key:"activeMonths",label:"Meses com lançamento",kind:"count"});
 return columns;
}
function tableValues(node,periods,state,cfg,totalDelta=null){
 const metrics=contextMetrics(node,periods,state,cfg),c=metrics.comparison;
 const values=[...periods.map(p=>periodValue(node.months,p)),metrics.total,c.a,c.b,c.delta,c.pct,metrics.ytdActual.value];
 if(bool(cfg.showVariationShare))values.splice(periods.length+5,0,variationShare(c.delta,totalDelta).value);
 if(cfg.budgetMember)values.push(metrics.ytdBudget.value,metrics.ytdComparison.delta);
 if(state.dimension==="history"||state.next==="history")values.push(node.dimension==="history"||!node.dimension&&state.dimension==="history"?monthsWithMovement(node,periods):null);
 return{values,metrics};
}
function detailRecords(records,state,cfg){
 return activeMode(cfg)==="budget"?records.filter(r=>r.period===state.b):records.filter(r=>recordRole(r)==="actual"&&(r.period===state.a||r.period===state.b));
}
function csvRows(items,totalNode,periods,state,cfg,label=p=>p){
 const columns=tableColumns(periods,state,cfg,label),quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const safe=v=>/^\s*[=+\-@\t\r]/.test(v)?"'"+v:v;
 const rows=[[F[state.dimension],...columns.map(c=>c.label)]];
 for(const item of [...items,{...totalNode,label:"Total do contexto"}]){
  const data=tableValues(item,periods,state,cfg,comparisonFor(totalNode,state,cfg).delta);
  rows.push([safe(item.label),...data.values.map((value,i)=>columns[i].kind==="count"?(value===null?"—":String(value)):money(value,columns[i].kind==="share"?false:cfg.invertSign,["percent","share"].includes(columns[i].kind)))]);
 }
 return"\uFEFF"+rows.map(row=>row.map(quote).join(";")).join("\r\n");
}
function money(v,invert=false,pct=false){if(v==null)return"—";return(v*(bool(invert)?-1:1)).toLocaleString("pt-BR",{minimumFractionDigits:pct?1:2,maximumFractionDigits:pct?1:2}).replace(/\./g," ")+(pct?"%":"");}
function switchPage(s,k){for(const f of s.path)s.filters[f.field]=selectionIds(f.id);s.path=[];s.page=k;s.dimension=k;s.focus=k;s.next=k==="group"?"account":k==="account"?"costCenter":"account";s.expanded.clear();s.details=false;s.limit=100;}
function changeFilter(s,k,values){
 const ids=selectionIds(values);if(ids.length)s.filters[k]=ids;else delete s.filters[k];
 if(k==="group"){delete s.filters.account;delete s.filters.costCenter;delete s.filters.supplier;s.path=[];}
 else{const index=s.path.findIndex(f=>f.field===k);s.path=index<0?s.path:s.path.slice(0,index);if(k==="account"){s.path=s.path.filter(f=>!["account","costCenter","supplier","history"].includes(f.field));delete s.filters.costCenter;delete s.filters.supplier;}}
 if(K.includes(k))delete s.filters.history;
 s.focus=k;s.expanded.clear();s.details=false;s.limit=100;
}
const title=s=>{const key=s.focus||s.dimension,count=s.path?.some(f=>f.field===key)?0:selectionIds(s.filters?.[key]).length;return({group:"Evolução do grupo de contas",account:"Evolução da conta",costCenter:"Evolução do centro de custo",supplier:"Evolução do fornecedor",history:"Evolução do histórico"}[key]||"Evolução do G&A")+(count>1?" · "+count+" selecionados":"");};

const Core={config,numeric,member,period,rowsOf,build,filter,choices,aggregate,compare,money,switchPage,changeFilter,title,dedupeTotals,ccList,ccKey,defaults:D,fields:F,recordRole,scenarioSeries,periodValue,sumPeriods,activeMode,comparisonFor,ytd,contextMetrics,ytdNote,tableColumns,tableValues,detailRecords,csvRows,positiveInt,displayedDelta,expenseDirection,variationShare,rankVariation,variationBridge,selectionIds,GROUPABLE,thresholdValue,materialityFor,applyMateriality,monthsWithMovement,monthShift,monthRange,movingAverage,ytdComparisonSeries,stackedSeries,evolutionData,abbreviatedMoney,buildSnapshot,createBuildCache};
if(typeof module!=="undefined"&&module.exports)module.exports=Core;if(typeof HTMLElement==="undefined"||typeof customElements==="undefined")return;
const css=[
':host{display:block;min-height:380px;height:100%;font:13px "Segoe UI",Arial,sans-serif;color:#19382c}*{box-sizing:border-box}button,input,select{font:inherit}button{cursor:pointer;border:1px solid #d6e2da;border-radius:6px;padding:7px 11px;background:white;color:#28503b}button:hover{background:#edf4ef}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #287a54;outline-offset:2px}',
'.app{padding:18px;background:#f5f8f5;min-height:100%}.head{display:flex;justify-content:space-between;gap:15px;align-items:start}h1{font-size:24px;margin:0 0 5px;letter-spacing:-.5px}h2{font-size:14px;margin:0 0 10px}.muted,.note{font-size:11px;color:#677b6d;line-height:1.5}.note{margin:8px 0}.tabs{display:flex;gap:5px;margin:16px 0 12px;flex-wrap:wrap}.tabs button{background:transparent;border:0}.tabs button[aria-pressed=true]{background:#2b513a;color:#fff;font-weight:650}',
'.controls{display:flex;gap:9px;align-items:end;flex-wrap:wrap;margin:10px 0}label{display:grid;gap:5px;flex:1;min-width:130px;font-size:11px;color:#536b5a}input,select{width:100%;min-width:0;padding:8px;border:1px solid #d6e0d8;border-radius:5px;background:white;color:#1f3c2c}select{cursor:pointer}',
'.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.card,.panel{padding:15px;background:white;border:1px solid #dfe7e0;border-radius:9px}.card span{font-size:11px;color:#6c7b71;display:block}.card b{font-size:clamp(16px,2.1vw,25px);font-variant-numeric:tabular-nums;display:block;margin:7px 0 4px;white-space:nowrap}.card small{font-size:10px;color:#738378}.good{color:#17804e}.bad{color:#ae3b30}',
'.bread{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin:10px 0}.bread button{padding:5px 8px;font-size:11px}.insights{display:grid;grid-template-columns:1.2fr 1fr;gap:12px;margin:14px 0}.chart{display:block;width:100%;height:190px}.rank{display:grid;gap:6px}.rank button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;padding:5px 8px;text-align:left;font-size:11px}.rank span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bar{height:3px;background:#edf2ee;grid-column:1/-1}.bar i{display:block;height:3px;background:#5a876b}',
'.matrix{padding:0;max-height:520px;overflow:auto;position:relative}table{border-collapse:separate;border-spacing:0;width:100%;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}th,td{padding:9px 12px;text-align:right;border-bottom:1px solid #e9efea;background:white}th{position:sticky;top:0;z-index:2;background:#edf4ef;font-size:11px;color:#3b5b47}th:first-child,td:first-child{text-align:left;position:sticky;left:0;z-index:1;white-space:normal;min-width:240px;max-width:340px}th:first-child{z-index:3}tbody tr:nth-child(even) td{background:#fafcfb}.total td{font-weight:700;background:#eaf2ec!important}.child td:first-child{padding-left:34px}.rowname{display:flex;align-items:center;gap:6px}.rowname .name{border:0;background:transparent;padding:0;text-align:left;flex:1;font-weight:inherit}.small{padding:2px 5px;font-size:11px}.a{background:#f7f8f4!important}.b{background:#f0f5ef!important}',
'.notice{padding:11px 14px;background:#fff7df;border:1px solid #eee0b8;border-radius:6px;margin:10px 0;font-size:12px;line-height:1.5}.notice button{margin:5px 8px 0 0}.error{padding:22px;background:white;border:1px solid #dee7df;border-radius:8px;line-height:1.6}.wraphead{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0 8px}.list{overflow:auto;max-height:480px}.list td{white-space:normal;min-width:130px;max-width:340px}.list th:first-child,.list td:first-child{min-width:100px}.pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;margin-top:10px}',

'.ranking-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ranking-panels .panel{min-width:0}.rank-kind{grid-column:1/-1;font-size:10px;line-height:1.4}.rank .bar{background:#e7ede9}.increase{color:#ae3b30}.reduction{color:#17804e}.bar i.increase{background:#ae3b30}.bar i.reduction{background:#17804e}.bridge-panel{margin:14px 0}.bridge-scroll{overflow-x:auto}.bridge-svg{display:block;width:100%;height:auto;min-height:280px}.bridge-bar{cursor:pointer;touch-action:manipulation}.bridge-bar:focus-visible{outline:none}.bridge-bar:focus-visible .bridge-value-bar{stroke:#142d21;stroke-width:3}.bridge-bar[aria-pressed=true] .bridge-value-bar{stroke:#142d21;stroke-width:2}.bridge-detail{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:42px;margin-top:8px}.bridge-detail-text{flex:1;min-width:180px}.bridge-explore[hidden]{display:none}.bridge-warning{color:#805119}.insights{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}@media(max-width:1100px){.insights{grid-template-columns:1fr}}@media(max-width:750px){.ranking-panels{grid-template-columns:1fr}}',

'.combo{position:relative;flex:1;min-width:180px;max-width:100%}.combo-label{display:block;font-size:11px;color:#536b5a;margin-bottom:5px}.combo-trigger{width:100%;display:flex;justify-content:space-between;text-align:left;padding:8px}.combo-panel{position:absolute;z-index:30;top:100%;left:0;width:max(100%,300px);max-width:min(90vw,420px);padding:12px;background:#fff;border:1px solid #bfcfc3;border-radius:8px;box-shadow:0 8px 25px #19382c26}.combo-actions{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.combo-actions button{font-size:10px;padding:6px}.combo-options{max-height:280px;overflow:auto}.combo-options label{display:flex;align-items:center;gap:8px;margin:0;padding:7px;min-width:0;font-size:12px;cursor:pointer}.combo-options input{width:16px;min-width:16px;height:16px;flex:none;padding:0}.combo-options [aria-selected=true]{background:#edf5ef}.combo-options input:focus-visible{outline-offset:3px}.context-selection{padding:4px 7px;border:1px solid #d6e2da;border-radius:5px;font-size:11px;background:#fff}.materiality-controls label{max-width:260px}.chart-views{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.chart-views [aria-pressed=true]{background:#2b513a;color:white}.chart-legend{display:flex;gap:8px 14px;flex-wrap:wrap;padding:0;list-style:none;font-size:11px;margin:10px 0}.chart-legend li{display:flex;align-items:center;gap:5px}.legend-symbol{font-weight:800;font-size:15px}.evolution-scroll{overflow-x:auto}.evolution-svg{display:block;width:100%;height:auto;min-height:300px}.chart-point{cursor:pointer;touch-action:manipulation}.chart-point:focus-visible{outline:none}.chart-point:focus-visible .chart-hit,.chart-point[aria-pressed=true] .chart-hit{stroke:#142d21;stroke-width:2}.chart-detail{white-space:pre-wrap;background:#edf4ef;border:1px solid #c7d9cc;border-radius:6px;padding:10px;margin:10px 0;font-size:12px;line-height:1.7}.chart-detail[hidden]{display:none}.base-zero{font-size:10px}.insights{grid-template-columns:1fr}.ranking-panels{grid-template-columns:repeat(2,minmax(0,1fr))}@media(max-width:750px){.ranking-panels{grid-template-columns:1fr}.combo{min-width:140px}}',
'@media(max-width:750px){.app{padding:10px}.insights{grid-template-columns:1fr}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}h1{font-size:20px}.head{flex-wrap:wrap}label{min-width:120px}.card b{font-size:20px}}'
].join("");
class Explorer extends HTMLElement{
 constructor(){super();this._root=this.attachShadow({mode:"open"});this._props={};this._binding=null;this._buildCache=createBuildCache();this._requests=new Map();this._generation=0;this._s={page:"group",dimension:"group",focus:"group",next:"account",filters:{},path:[],expanded:new Set(),query:"",from:"",to:"",a:"",b:"",sort:"delta",chartView:"monthly",materialityMinValue:null,materialityMinPercent:null,materialityMode:null,details:false,detailFilters:[],offset:0,limit:100};this._root.addEventListener("change",e=>this._change(e));this._root.addEventListener("click",e=>this._click(e));this._root.addEventListener("pointerdown",e=>{if(e.target.closest?.("[data-bridge]"))this._bridgePointer=e.pointerType;});this._combo=null;this._outsideCombo=e=>{if(this._combo&&!(e.composedPath?.()||[]).some(n=>n?.dataset?.combo===this._combo.field))this._closeCombo(false);};this._root.addEventListener("input",e=>this._input(e));this._root.addEventListener("keydown",e=>this._keyDown(e));}
 connectedCallback(){if(typeof document!=="undefined"){document.addEventListener("pointerdown",this._outsideCombo);document.addEventListener("focusin",this._outsideCombo);}this._render();}
 disconnectedCallback(){this._buildCache.clear();if(typeof document!=="undefined"){document.removeEventListener("pointerdown",this._outsideCombo);document.removeEventListener("focusin",this._outsideCombo);}this._combo=null;}
 onCustomWidgetBeforeUpdate(p){this._update(p);}
 onCustomWidgetAfterUpdate(p){this._update(p);this._render();}
 onCustomWidgetResize(){}
 _update(p={}){if("explorerConfig"in p&&p.explorerConfig!==this._props.explorerConfig){this._buildCache.clear();this._generation++;this._requests.clear();this._combo=null;this._s.materialityMinValue=null;this._s.materialityMinPercent=null;this._s.materialityMode=null;this._s.path=[];this._s.expanded.clear();this._s.details=false;}Object.assign(this._props,p);if("financialData"in p){if(this._binding!==p.financialData)this._buildCache.clear();this._binding=p.financialData;}}
 set financialData(v){if(this._binding!==v)this._buildCache.clear();this._binding=v;if(this.isConnected)this._render();}
 get financialData(){return this._binding;}
 set explorerConfig(v){this._update({explorerConfig:v});if(this.isConnected)this._render();}
 get explorerConfig(){return this._props.explorerConfig||"{}";}
 set widgetTitle(v){this._props.widgetTitle=v;if(this.isConnected)this._render();}
 get widgetTitle(){return this._props.widgetTitle||"G&A | Análise exploratória";}
 _handle(){try{return this.dataBindings?.getDataBinding?.("financialData")||this.dataBindings?.financialData||(typeof this._binding?.getDataSource==="function"?this._binding:null);}catch(_){return null;}}
 _getBinding(){return this._binding||this._handle();}
 _filters(){return Object.entries(this._s.filters).map(([field,ids])=>({field,ids:selectionIds(ids)})).filter(f=>f.ids.length);}
 _analysisCfg(){const cfg=this._model.cfg,s=this._s;return{...cfg,materialityMinValue:s.materialityMinValue??cfg.materialityMinValue,materialityMinPercent:s.materialityMinPercent??cfg.materialityMinPercent,materialityMode:s.materialityMode??cfg.materialityMode};}
 _contextLabel(f){const ids=selectionIds(f.ids??f.id);if(ids.length>1)return F[f.field]+": "+ids.length+" selecionados";return F[f.field]+": "+(f.label||choices(this._model.records,f.field).find(x=>x.id===ids[0])?.label||ids[0]||"Todos");}
 _materialityNote(result){return result.hiddenCount?result.hiddenCount+" itens ocultos por materialidade, valor total R$ "+this._fmt(result.hiddenDelta):"";}
 _materialityControls(){const cfg=this._analysisCfg();return'<div class="controls materiality-controls"><label>Materialidade mínima (R$)<input type="number" min="0" step="any" data-control="materialityMinValue" aria-label="Materialidade mínima em reais" placeholder="Desligada" value="'+esc(cfg.materialityMinValue)+'"></label><label>Materialidade mínima (%)<input type="number" min="0" step="any" data-control="materialityMinPercent" aria-label="Materialidade mínima percentual" placeholder="Desligada" value="'+esc(cfg.materialityMinPercent)+'"></label>'+this._select("Combinar limites","materialityMode",[{id:"and",label:"E"},{id:"or",label:"OU"}],cfg.materialityMode)+'</div>';}

 _detail(k,rows=this._model?.records||[]){return rows.some(r=>!r[k].all&&r.value!==0);}
 _needs(k){const m=this._model;if(!m?.aliases[k])return false;const r=filter(m.records,[...this._filters(),...this._s.path].filter(f=>f.field!==k),this._s.query);return["actual",...(m.cfg.budgetMember?["budget"]:[])].some(role=>{const rows=r.filter(row=>recordRole(row)===role);return rows.some(row=>row[k].all)&&!this._detail(k,rows);});}
 _fmt(v,pct=false){return money(v,this._model.cfg.invertSign,pct);}
 _shareFmt(share){return money(share?.value,false,true);}
 _good(d){if(!d||this._model.cfg.deltaPolarity==="neutral")return"";const v=d*(bool(this._model.cfg.invertSign)?-1:1);return(this._model.cfg.deltaPolarity==="lower_better"?v<0:v>0)?"good":"bad";}
 _pl(p){return p?new Date(+p.slice(0,4),+p.slice(5)-1,1).toLocaleDateString("pt-BR",{month:"short",year:"2-digit"}):"—";}
 _options(list,value,empty=""){return(empty?'<option value="">'+esc(empty)+'</option>':"")+list.map(x=>{const id=typeof x==="string"?x:x.id,label=typeof x==="string"?this._pl(x):x.label;return'<option value="'+esc(id)+'" '+(id===value?"selected":"")+'>'+esc(label)+'</option>';}).join("");}
 _select(label,k,list,value,empty="",disabled=false){return'<label>'+esc(label)+'<select data-control="'+k+'" aria-label="'+esc(label)+'" '+(disabled?"disabled":"")+'>'+this._options(list,value,empty)+'</select></label>';}
 _action(filters,next,label){const id=this._actions.length;this._actions.push({filters,next,label});return id;}
 async _load(k,retry=false){
  if(!GROUPABLE.includes(k))return;if(retry)this._requests.delete(k);if(this._requests.has(k)||!this._needs(k))return;
  const state={status:"loading",message:"Solicitando detalhe de "+F[k]+" ao SAC…"},token=this._generation;this._requests.set(k,state);this._render();
  try{const db=this._handle(),ds=await db?.getDataSource?.();if(!db||!ds)throw Error("Inclua "+F[k]+" no construtor SAC e selecione sua apresentação plana.");const dimension=this._model.dimIds[k];if(!dimension)throw Error("Inclua "+F[k]+" no feed de dimensões.");
   if(typeof db.getDimensions==="function"&&typeof db.addDimensionToFeed==="function"){const dims=await db.getDimensions("dimensions");if(Array.isArray(dims)&&!dims.includes(dimension))await db.addDimensionToFeed("dimensions",dimension);}
   if(token!==this._generation)return;
   const filters=typeof ds.getDimensionFilters==="function"?await ds.getDimensionFilters(dimension):[];
   const memberFilter=(filters||[]).some(f=>[...(Array.isArray(f.values)?f.values:[]),f.value].filter(v=>v!=null&&v!=="").some(v=>!isAll(typeof v==="object"?v.id??v.value:v))||["from","to","less","lessOrEqual","greater","greaterOrEqual"].some(p=>f[p]!=null));
   if(memberFilter)throw Error("Há filtro de membros em "+F[k]+" no SAC. Esse filtro foi preservado: ajuste o nível da hierarquia no construtor para retornar o detalhe.");
   if(typeof ds.setHierarchy!=="function")throw Error("Selecione a apresentação plana de "+F[k]+" no construtor SAC.");
   await ds.setHierarchy(dimension,"@FlatHierarchy");if(token!==this._generation)return;this._buildCache.clear();state.status="requested";state.message="Detalhe solicitado. Se o SAC continuar retornando apenas o total, ajuste a hierarquia de "+F[k]+" no construtor.";
  }catch(e){if(token!==this._generation)return;state.status="error";state.message=e.message||String(e);}
  if(token===this._generation)this._render();
 }
 _notice(k,inline=false){const r=this._requests.get(k);return'<div class="'+(inline?"note":"notice")+'">'+esc(r?.message||("O SAC retornou apenas o total de "+F[k]+". É necessário carregar os itens detalhados."))+(r?.status==="loading"?"":'<br><button data-load="'+k+'">Carregar '+esc(F[k].toLowerCase())+'</button>')+'</div>';}
 _render(){
  const priorFocus=this._root.activeElement,comboField=this._combo?.field;
  const comboFocus=comboField&&priorFocus?.dataset?.comboSearch===comboField?{field:comboField,kind:"search",caret:priorFocus.selectionStart}:comboField&&priorFocus?.dataset?.filterOption===comboField?{field:comboField,kind:"option",id:priorFocus.dataset.filterId}:null;
  this._actions=[];
  try{const m=this._buildCache.get(this._getBinding(),this.explorerConfig);this._model=m;
   if(!m.records.length){this._root.innerHTML='<style>'+css+'</style><div class="app"><h1>'+esc(this.widgetTitle)+'</h1><div class="error">Aguardando dados do indicador G&A no SAC, ou sem registros nos filtros da origem.'+(m.skipped?' '+m.skipped+' registros sem valor bruto/período válido.':"")+'</div></div>';return;}
   const s=this._s,periods=m.periods,available=m.available,actualPeriods=m.actualPeriods?.length?m.actualPeriods:periods,mode=activeMode(m.cfg);for(const k of GROUPABLE)if(!this._needs(k))this._requests.delete(k);
   if(!periods.includes(s.from))s.from=actualPeriods[0];if(!periods.includes(s.to))s.to=actualPeriods.at(-1);if(!periods.includes(s.a))s.a=actualPeriods.at(-2)||actualPeriods.at(-1);if(!periods.includes(s.b))s.b=actualPeriods.at(-1);
   const vp=periods.filter(p=>p>=s.from&&p<=s.to),filters=this._filters(),rows=filter(m.records,[...filters,...s.path],s.query),totalNode={...scenarioSeries(rows),records:rows},totals=totalNode.months;
   this._current=rows;this._visiblePeriods=vp;this._totalNode=totalNode;
   const rootExists=available.includes(s.page);if(!available.includes(s.dimension))s.dimension=available[0];
   if(s.next&&(!available.includes(s.next)||s.next===s.dimension||s.path.some(f=>f.field===s.next)))s.next=available.find(k=>k!==s.dimension&&!s.path.some(f=>f.field===k))||"";
   const allItems=aggregate(rows,s.dimension,vp),analysisCfg=this._analysisCfg(),materiality=applyMateriality(allItems,s,analysisCfg),list=materiality.visible,delta=g=>comparisonFor(g,s,m.cfg).delta;
   const magnitude=g=>Number.isFinite(delta(g))?Math.abs(delta(g)):-Infinity;
   list.sort((a,b)=>s.sort==="name"?a.label.localeCompare(b.label,"pt-BR"):s.sort==="current"?Math.abs(periodValue(b.months,s.b)||0)-Math.abs(periodValue(a.months,s.b)||0):magnitude(b)-magnitude(a));
   const controls=K.filter(k=>available.includes(k)).map(k=>this._comboControl(k)).join("");
   const metrics=contextMetrics(totalNode,vp,s,m.cfg),c=metrics.comparison;
   const card=(label,value,note,cl="")=>'<div class="card"><span>'+esc(label)+'</span><b class="'+cl+'">'+esc(value)+'</b><small>'+esc(note)+'</small></div>';
   const monthNote=(value,label)=>Number.isFinite(value)?this._pl(s.b):"Sem registro de "+label+" em "+this._pl(s.b);
   const cards=card(mode==="budget"?"Orçado do mês":"Mês de referência",this._fmt(c.a),mode==="budget"?monthNote(c.a,"Orçado"):this._pl(s.a))+
    card(mode==="budget"?"Realizado do mês":"Mês de análise",this._fmt(c.b),monthNote(c.b,"Realizado"))+
    card("Variação absoluta",this._fmt(c.delta),c.status||(mode==="budget"?"Realizado − Orçado":this._pl(s.b)+" − "+this._pl(s.a)),this._good(c.delta))+
    card(mode==="budget"?"Variação %":"Variação percentual",this._fmt(c.pct,true),c.status||(mode==="budget"?"(Realizado − Orçado) / |Orçado|":"(análise − referência) / |referência|"),this._good(c.delta));
   const ya=metrics.ytdActual,ybase=m.cfg.budgetMember?metrics.ytdBudget:metrics.ytdPrevious,yc=metrics.ytdComparison;
   const rangeNote="jan–"+this._pl(s.b),baseNote=m.cfg.budgetMember?(ytdNote(ybase)||rangeNote):(ybase.presentCount?(ytdNote(ybase)||"Mesmo intervalo no ano anterior"):"Sem base do ano anterior");
   const coverage=[ytdNote(ya),ytdNote(ybase)].filter(Boolean).join(" · ");
   const ytdCards=card("YTD Realizado",this._fmt(ya.value),ytdNote(ya)||rangeNote)+
    card(m.cfg.budgetMember?"YTD Orçado":"YTD do ano anterior",this._fmt(ybase.value),baseNote)+
    card("Variação absoluta YTD",this._fmt(yc.delta),yc.status||coverage||"Realizado − "+(m.cfg.budgetMember?"Orçado":"ano anterior"),this._good(yc.delta))+
    card("Variação % YTD",this._fmt(yc.pct,true),yc.status||coverage||"Comparação dos acumulados no mesmo intervalo",this._good(yc.delta));
   const bread='<button data-action="home">Visão completa</button>'+filters.map(f=>'<span class="context-selection">'+esc(this._contextLabel(f))+'</span>').join("")+s.path.map((f,i)=>'<span>›</span><button data-bread="'+i+'">'+esc(F[f.field]+": "+f.label)+'</button>').join("");
   const rankings=rankVariation(list,c.delta,s,analysisCfg),ranking=this._rankingPanels(rankings),bridge=this._bridge(variationBridge(allItems,totalNode,s,m.cfg,list));
   const needAccount=this._needs("account"),needCurrent=this._needs(s.dimension),notices=[...(needAccount?["account"]:[]),...(needCurrent&&s.dimension!=="account"?[s.dimension]:[])].map(k=>this._notice(k)).join("")+(m.budgetError?'<div class="notice" role="status">'+esc(m.budgetError)+'</div>':"")+(m.cfg.compareMode==="budget"&&!m.cfg.budgetMember?'<div class="notice" role="status">Configure o membro da versão Orçado para usar Realizado × Orçado. Comparação mensal mantida.</div>':"");
   const table=this._table(list,vp,totalNode),labels=[...filters,...s.path].map(f=>this._contextLabel(f));
   this._root.innerHTML='<style>'+css+'</style><div class="app"><div class="head"><div><h1>'+esc(this.widgetTitle)+'</h1><div class="muted">'+esc(m.cfg.currencyLabel)+' · reais · '+esc(m.sourceLabel)+(m.measure?' · '+esc(m.measure):"")+(m.scenario?' · '+esc(m.scenario):"")+' · v1.0.6</div></div><button data-action="csv">Exportar tabela CSV</button></div>'+
    '<nav class="tabs" aria-label="Visões de análise">'+K.map(k=>'<button data-page="'+k+'" aria-pressed="'+(s.page===k)+'">'+esc(F[k])+'</button>').join("")+'</nav><div class="controls">'+controls+'</div><div class="controls">'+this._select("Exibir a partir de","from",periods,s.from)+this._select("Exibir até","to",periods,s.to)+(mode==="months"?this._select("Mês de referência","a",periods,s.a):"")+this._select("Mês de análise","b",periods,s.b)+'<label>Buscar nos dados e histórico<input type="search" aria-label="Buscar nos dados e histórico" data-control="query" value="'+esc(s.query)+'" placeholder="Texto ou código"></label><button data-action="clear">Limpar filtros</button></div>'+notices+
    (rootExists?'<div class="cards">'+cards+'</div><div class="cards">'+ytdCards+'</div><div class="bread">'+bread+'</div><div class="controls">'+this._select("Agrupar por","dimension",available.filter(k=>!s.path.some(f=>f.field===k)).map(k=>({id:k,label:F[k]})),s.dimension)+this._select("Quebrar por","next",available.filter(k=>k!==s.dimension&&!s.path.some(f=>f.field===k)).map(k=>({id:k,label:F[k]})),s.next,"Sem quebra")+this._select("Ordenar por","sort",[{id:"delta",label:"Maior variação absoluta"},{id:"current",label:"Maior valor no mês de análise"},{id:"name",label:"Nome"}],s.sort)+'<button data-action="details">Ver registros do contexto</button></div>'+
    (this._materialityNote(materiality)?'<p class="note" role="status">'+esc(this._materialityNote(materiality))+'</p>':"")+this._materialityControls()+'<div class="insights"><section class="panel"><h2>'+esc(title(s))+'</h2><p class="note">'+esc(labels.length?labels.join(" · "):"Somatório dos itens do contexto")+'</p>'+this._chart(vp,totalNode)+'</section>'+ranking+'</div>'+bridge+'<p class="note">Participação = delta do item ÷ delta total do contexto × 100. Os percentuais podem ultrapassar 100% ou ser negativos quando aumentos e reduções se compensam.</p><div class="wraphead"><h2>Matriz mensal · '+esc(F[s.dimension])+'</h2><span class="muted">'+list.length+' itens · + abre a quebra; o nome explora o item</span></div><section class="panel matrix">'+table+'</section><p class="note">Valores em reais. Filtros listam apenas itens com movimento no indicador recebido e no contexto selecionado. O escopo G&A deve estar definido na origem SAC. Comparações respeitam o modo configurado. O total exibido soma o intervalo da matriz; o YTD usa janeiro até o mês de análise no mesmo ano. Meses sem registro são apresentados como indisponíveis.'+(m.skipped?' '+m.skipped+' registros sem valor/período válido foram excluídos.':"")+(m.suppressed?' '+m.suppressed+' totais sobrepostos ao detalhe foram desconsiderados.':"")+'</p>'+(s.details?this._details():""):
    '<div class="error">Inclua '+esc(F[s.page])+' no feed e configure seu campo no painel de estilo.</div>')+'</div>';
   if(comboFocus&&this._combo?.field===comboFocus.field){this._focusCombo(comboFocus.kind,comboFocus.id);if(comboFocus.kind==="search"){const input=this._root.querySelector('[data-combo-search="'+comboFocus.field+'"]');try{input?.setSelectionRange?.(comboFocus.caret,comboFocus.caret);}catch(_){}}}
   if(needAccount&&bool(m.cfg.autoAccountDetail)&&!this._requests.has("account"))Promise.resolve().then(()=>this._load("account"));
  }catch(e){this._root.innerHTML='<style>'+css+'</style><div class="app"><h1>'+esc(this.widgetTitle)+'</h1><div class="error"><b>Configuração dos dados</b><p>'+esc(e.message)+'</p></div></div>';}
 }
 _table(list,periods,totalNode){
  const s=this._s,cfg=this._analysisCfg(),columns=tableColumns(periods,s,cfg,p=>this._pl(p)),totalDelta=comparisonFor(totalNode,s,cfg).delta;this._matrixRows=[];
  const cells=g=>{
   const {values,metrics}=tableValues(g,periods,s,cfg,totalDelta);
   return values.map((value,i)=>{
    const col=columns[i],delta=col.key==="ytdDelta"?metrics.ytdComparison.delta:metrics.comparison.delta;
    const cl=col.key==="base"?"a":col.key==="analysis"?"b":["delta","pct","ytdDelta"].includes(col.key)?this._good(delta):"";
    const detail=col.key==="ytdActual"?ytdNote(metrics.ytdActual):col.key==="ytdBudget"?ytdNote(metrics.ytdBudget):col.key==="share"?variationShare(metrics.comparison.delta,totalDelta).status:"";
    const noData=value===null?"Sem registro":detail;
    return'<td class="'+cl+'"'+(noData?' title="'+esc(noData)+'"':"")+'>'+(col.kind==="count"?(value===null?"—":String(value)):col.kind==="share"?this._shareFmt({value}):this._fmt(value,col.kind==="percent"))+(detail?' <small class="muted">'+esc(detail)+'</small>':"")+'</td>';
   }).join("");
  };
  const render=(g,k,parents=[],child=false)=>{const id=this._action([...parents,{field:k,id:g.id,label:g.label}],s.next,g.label),open=s.expanded.has(JSON.stringify([k,g.id]));this._matrixRows.push({...g,label:(child?"  ":"")+g.label});return'<tr class="'+(child?"child":"")+'"><td><div class="rowname">'+(!child&&s.next?'<button class="small" data-expand="'+id+'" aria-expanded="'+open+'" aria-label="'+esc((open?"Recolher ":"Abrir ")+g.label)+'">'+(open?"−":"+")+'</button>':"")+'<button class="name" aria-label="'+esc("Explorar "+g.label)+'" data-explore="'+id+'">'+esc(g.label)+'</button>'+(materialityFor(g,s,cfg).baseZero?'<small class="muted">Base zero</small>':"")+'<button class="small" data-detail="'+id+'" aria-label="'+esc("Ver registros de "+g.label)+'">⋯</button></div></td>'+cells(g)+'</tr>';};
  let body="";for(const g of list.slice(0,s.limit)){body+=render(g,s.dimension);if(s.next&&s.expanded.has(JSON.stringify([s.dimension,g.id]))){const childScope=applyMateriality(aggregate(g.records,s.next,periods),s,cfg),children=childScope.visible.sort((a,b)=>Math.abs(b.total)-Math.abs(a.total));if(childScope.hiddenCount)body+='<tr><td colspan="'+(columns.length+1)+'" class="note">'+esc(g.label+": "+this._materialityNote(childScope))+'</td></tr>';if(!children.length&&g.records.some(r=>r[s.next].all))body+='<tr><td colspan="'+(columns.length+1)+'">'+this._notice(s.next,true)+'</td></tr>';for(const child of children.slice(0,100))body+=render(child,s.next,[{field:s.dimension,id:g.id,label:g.label}],true);if(children.length>100)body+='<tr><td colspan="'+(columns.length+1)+'">Entre no item principal para visualizar os demais '+(children.length-100)+' itens.</td></tr>';}}
  if(!list.length)body='<tr><td colspan="'+(columns.length+1)+'">'+(this._current.length?'Sem itens visíveis: verifique materialidade ou detalhamento da dimensão.':'Sem registros para os filtros selecionados.')+'</td></tr>';
  if(list.length>s.limit)body+='<tr><td colspan="'+(columns.length+1)+'"><button data-action="more">Mostrar mais 100 itens</button> · '+s.limit+' de '+list.length+'</td></tr>';
  return'<table><thead><tr><th>'+esc(F[s.dimension])+'</th>'+columns.map(col=>'<th>'+esc(col.label)+'</th>').join("")+'</tr></thead><tbody>'+body+'<tr class="total"><td>Total do contexto</td>'+cells(totalNode)+'</tr></tbody></table>';
 }


 _comboResults(field){const items=choices(this._model.records,field,this._filters(),this._s.path,this._s.query),q=norm(this._combo?.field===field?this._combo.query:"");return items.filter(x=>!q||norm(x.label).includes(q)||norm(x.id).includes(q));}
 _comboControl(field){
  const open=this._combo?.field===field,selected=new Set(selectionIds(this._s.filters[field])),pending=this._needs(field),items=this._comboResults(field),count=selected.size;
  const name=F[field],trigger="filter-trigger-"+field,listId="filter-options-"+field;
  let panel="";
  if(open)panel='<div class="combo-panel" data-combo-panel="'+field+'"><input type="search" role="combobox" aria-label="Buscar em '+esc(name)+'" aria-expanded="true" aria-autocomplete="list" aria-controls="'+listId+'" data-combo-search="'+field+'" value="'+esc(this._combo.query)+'" placeholder="Buscar nome ou código"><div class="combo-actions"><button data-combo-action="all" data-field="'+field+'" aria-label="Selecionar todos os resultados de '+esc(name)+'">Selecionar todos os resultados</button><button data-combo-action="clear" data-field="'+field+'" aria-label="Limpar seleção de '+esc(name)+'">Limpar</button></div><div id="'+listId+'" class="combo-options" role="listbox" aria-label="Opções de '+esc(name)+'" aria-multiselectable="true">'+items.slice(0,200).map(x=>'<div role="option" aria-selected="'+selected.has(x.id)+'"><label><input type="checkbox" data-filter-option="'+field+'" data-filter-id="'+esc(x.id)+'" aria-label="Selecionar '+esc(x.label)+'" '+(selected.has(x.id)?"checked":"")+'><span>'+esc(x.label)+' <small>'+esc(x.id)+'</small></span></label></div>').join("")+(items.length?"":'<p class="note">Sem resultados nesta busca.</p>')+'</div>'+(items.length>200?'<p class="note">Refine a busca para ver mais · '+items.length+' resultados.</p>':"")+'<p class="note" role="status">'+count+' selecionados. Selecionar todos inclui todos os resultados da busca.</p></div>';
  return'<div class="combo" data-combo="'+field+'"><span class="combo-label" id="filter-label-'+field+'">'+esc(name)+'</span><button id="'+trigger+'" class="combo-trigger" data-combo-toggle="'+field+'" aria-label="'+esc(name)+': '+(count?count+' selecionados':pending?'Aguardando detalhamento':'Todos')+'" aria-expanded="'+open+'" aria-haspopup="listbox" '+(open?'aria-controls="'+listId+'" ':"")+(pending?"disabled":"")+'>'+(count?count+' selecionados':pending?'Aguardando detalhamento':items.length?'Todos':'Sem movimento no contexto')+' <span aria-hidden="true">▾</span></button>'+panel+'</div>';
 }
 _focusCombo(kind="search",id=null){
  const field=this._combo?.field;if(!field)return;
  const target=kind==="search"?this._root.querySelector('[data-combo-search="'+field+'"]'):[...(this._root.querySelectorAll?.('[data-filter-option="'+field+'"]')||[])].find(x=>x.dataset.filterId===id);
  (target||this._root.querySelector('[data-combo-search="'+field+'"]'))?.focus?.();
 }
 _closeCombo(restoreFocus=true){
  const field=this._combo?.field;if(!field)return;this._combo=null;
  this._root.querySelector('[data-combo-panel="'+field+'"]')?.remove?.();
  const trigger=this._root.querySelector("#filter-trigger-"+field);trigger?.setAttribute?.("aria-expanded","false");trigger?.removeAttribute?.("aria-controls");if(restoreFocus)trigger?.focus?.();
 }
 _comboClick(e){
  const toggle=e.target.closest?.("[data-combo-toggle]");
  if(toggle){const field=toggle.dataset.comboToggle;if(!K.includes(field))return true;if(this._combo?.field===field)this._closeCombo();else{this._combo={field,query:""};this._render();this._focusCombo();}return true;}
  const action=e.target.closest?.("[data-combo-action]");
  if(action){const field=action.dataset.field,ids=action.dataset.comboAction==="all"?[...selectionIds(this._s.filters[field]),...this._comboResults(field).map(x=>x.id)]:[];changeFilter(this._s,field,ids);this._render();this._focusCombo();return true;}
  return false;
 }
 _input(e){
  const field=e.target.dataset?.comboSearch;if(!field||this._combo?.field!==field)return;
  const caret=e.target.selectionStart;this._combo.query=e.target.value;this._render();this._focusCombo();
  const search=this._root.querySelector('[data-combo-search="'+field+'"]');try{search?.setSelectionRange?.(caret,caret);}catch(_){}
 }
 _keyDown(e){
  if(this._combo){
   if(e.key==="Escape"){e.preventDefault();e.stopPropagation?.();this._closeCombo();return;}
   const field=this._combo.field,isSearch=e.target.dataset?.comboSearch===field,options=[...(this._root.querySelectorAll?.('[data-filter-option="'+field+'"]')||[])],index=options.indexOf(e.target);
   if((isSearch||index>=0)&&(["ArrowDown","ArrowUp"].includes(e.key)||isSearch&&e.key==="Enter"||index>=0&&["Home","End"].includes(e.key))){
    e.preventDefault();const next=e.key==="Home"?0:e.key==="End"?options.length-1:isSearch?(e.key==="ArrowUp"?options.length-1:0):(index+(e.key==="ArrowUp"?-1:1)+options.length)%options.length;options[next]?.focus?.();return;
   }
   if(index>=0&&e.key==="Enter"){e.preventDefault();e.target.click?.();return;}
  }
  const chart=e.target.closest?.("[data-chart-point]");
  if(chart&&["Enter"," "].includes(e.key)){e.preventDefault();this._showChartDetail(Number(chart.dataset.chartPoint));return;}
  if(["Enter"," "].includes(e.key)&&e.target.closest?.("[data-bridge]")){e.preventDefault();this._click({target:e.target,bridgeKeyboard:true});}
 }

 _rankingPanels(rankings){
  const block=(entries,label,direction)=>{
   const rows=entries.map(entry=>{const g=entry.item,id=this._action([{field:this._s.dimension,id:g.id,label:g.label}],this._s.next,g.label),word=direction==="increase"?"Aumento":"Redução",share=this._shareFmt(entry.share),note=(entry.share.status?share+" · "+entry.share.status:share+" da variação total")+(comparisonFor(g,this._s,this._model.cfg).a===0?" · Base zero":"");
    return'<button data-explore="'+id+'" aria-label="'+esc("Explorar "+g.label+". "+word+": "+this._fmt(entry.delta)+". "+note)+'"><span>'+esc(g.label)+'</span><b class="'+direction+'">'+esc(this._fmt(entry.delta))+'</b><small class="rank-kind '+direction+'">'+esc(word+" · "+note)+'</small><div class="bar" aria-hidden="true"><i class="'+direction+'" style="width:'+(rankings.maximum?Math.abs(entry.delta)/rankings.maximum*100:0)+'%"></i></div></button>';
   }).join("");
   return'<section class="panel"><h2>'+esc(label)+'</h2><div class="rank">'+(rows||'<p class="muted">Sem movimentos comparáveis neste bloco.</p>')+'</div>'+(rankings.status?'<p class="note">'+esc(rankings.status)+'</p>':"")+'</section>';
  };
  return'<div class="ranking-panels">'+block(rankings.increases,"Maiores aumentos de despesa","increase")+block(rankings.reductions,"Maiores reduções de despesa","reduction")+'</div>';
 }
 _bridge(model){
  this._bridgeItems=[];
  if(!model.available)return'<section class="panel bridge-panel"><h2>Ponte de variação</h2><p class="note">Sem base e análise comparáveis para construir a ponte.</p></section>';
  const sign=bool(this._model.cfg.invertSign)?-1:1,step=116,left=150,barWidth=52,width=left+model.segments.length*step+25;
  const levels=[0,...model.segments.flatMap(x=>[x.start*sign,x.end*sign])],lo=Math.min(...levels),hi=Math.max(...levels),span=hi-lo||1;
  const y=value=>238-(value-lo)/span*182,x=i=>left+i*step,colors={increase:"#ae3b30",reduction:"#17804e",neutral:"#75877d",total:"#315f7a"};
  let connectors="";
  for(let i=0;i<model.segments.length-1;i++){const level=model.segments[i].end*sign;connectors+='<line x1="'+(x(i)+barWidth)+'" x2="'+x(i+1)+'" y1="'+y(level)+'" y2="'+y(level)+'" stroke="#87988d" stroke-dasharray="3 3"/>';}
  if(!model.closed){const end=model.segments.length-1;connectors+='<line x1="'+(x(end)-8)+'" x2="'+(x(end)-8)+'" y1="'+y(model.segments[end-1].end*sign)+'" y2="'+y(model.comparison.b*sign)+'" stroke="#805119" stroke-width="2" stroke-dasharray="3 3"/>';}
  const bars=model.segments.map((segment,i)=>{
   const start=segment.start*sign,end=segment.end*sign,trueHeight=Math.abs(y(start)-y(end)),height=Math.max(4,trueHeight),top=(y(start)+y(end))/2-height/2;
   const direction=segment.direction,word=direction==="increase"?"Aumento":direction==="reduction"?"Redução":direction==="total"?"Total":"Sem variação";
   const note=segment.kind==="base"||segment.kind==="final"?segment.share.status:this._shareFmt(segment.share)+" da variação total"+(segment.share.status?" · "+segment.share.status:""),detail=segment.label+" · "+word+": "+this._fmt(segment.value)+" · "+note+(segment.item&&comparisonFor(segment.item,this._s,this._model.cfg).a===0?" · Base zero":"");
   const action=segment.kind==="driver"?this._action([{field:this._s.dimension,id:segment.item.id,label:segment.item.label}],this._s.next,segment.label):null;
   this._bridgeItems.push({detail,action,label:segment.label});
   const short=segment.label.length>18?segment.label.slice(0,17)+"…":segment.label;
   return'<g class="bridge-bar" data-bridge="'+i+'" tabindex="0" role="button" aria-pressed="false" aria-label="'+esc(detail+(action!==null?". Explorar item.":". Mostrar detalhes."))+'" data-start="'+segment.start+'" data-end="'+segment.end+'"><rect x="'+(x(i)-8)+'" y="'+((y(start)+y(end))/2-Math.max(24,height)/2)+'" width="'+(barWidth+16)+'" height="'+Math.max(24,height)+'" fill="transparent"/><rect class="bridge-value-bar" x="'+x(i)+'" y="'+top+'" width="'+barWidth+'" height="'+height+'" fill="'+colors[direction]+'"/><text x="'+(x(i)+barWidth/2)+'" y="'+Math.max(20,top-9)+'" text-anchor="middle" font-size="11" fill="#19382c">'+esc(this._fmt(segment.value))+'</text><text x="'+(x(i)+barWidth/2)+'" y="278" text-anchor="middle" font-size="11" fill="#19382c">'+esc(short)+'</text><text x="'+(x(i)+barWidth/2)+'" y="297" text-anchor="middle" font-size="10" fill="'+colors[direction]+'">'+esc(word)+'</text></g>';
  }).join("");
  const warning=!model.closed?'<p class="note bridge-warning" role="status">Ponte não conciliada · Diferença: '+esc(this._fmt(model.difference))+' (final − fechamento calculado).'+(model.difference!==0&&Math.abs(model.difference)<0.005?' Resíduo inferior a um centavo.':"")+'</p>':"";
  const incomplete=model.incompleteCount?'<p class="note">'+model.incompleteCount+' itens sem comparação completa ficaram fora dos drivers e de Outros; ausências não foram convertidas em zero.</p>':"";
  const zero=model.comparison.delta===0?'<p class="note">Variação total nula</p>':"";
  return'<section class="panel bridge-panel"><h2>Ponte de variação</h2><p class="note">'+esc(F[this._s.dimension])+' · '+esc(activeMode(this._model.cfg)==="budget"?"Orçado → Realizado · "+this._pl(this._s.b):this._pl(this._s.a)+" → "+this._pl(this._s.b))+'</p><div class="bridge-scroll"><svg class="bridge-svg" style="min-width:'+width+'px" viewBox="0 0 '+width+' 315" role="group" aria-label="Ponte de variação por '+esc(F[this._s.dimension])+'"><line x1="'+(left-15)+'" x2="'+(width-15)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#455e4e" stroke-width="1.5"/><text x="5" y="'+(y(0)-5)+'" font-size="11" fill="#455e4e">Zero · '+esc(this._fmt(0))+'</text><text x="5" y="30" font-size="11" fill="#455e4e">'+esc(this._fmt(hi/sign))+'</text>'+connectors+bars+'</svg></div><div class="bridge-detail"><span class="note bridge-detail-text" role="status" aria-live="polite">Toque em uma barra para ver os detalhes; use “Explorar item” para abrir o item. Mouse e teclado abrem os drivers diretamente.</span><button class="bridge-explore" data-explore="" aria-label="Explorar item selecionado na ponte" hidden>Explorar item</button></div>'+warning+incomplete+zero+'<p class="note">Outros soma os itens comparáveis restantes, inclusive os ocultos por materialidade. Altura mínima apenas visual; os conectores usam os valores brutos. Aumento, redução e total são identificados por cor e rótulo.</p></section>';
 }
 _showBridgeDetail(index){
  const item=this._bridgeItems?.[index];if(!item)return;
  const text=this._root.querySelector(".bridge-detail-text"),button=this._root.querySelector(".bridge-explore");
  if(text)text.textContent=item.detail;
  if(button){button.hidden=item.action===null;button.dataset.explore=item.action===null?"":String(item.action);button.setAttribute("aria-label","Explorar "+item.label);}
  this._root.querySelectorAll?.("[data-bridge]").forEach(el=>el.setAttribute("aria-pressed",Number(el.dataset.bridge)===index?"true":"false"));
 }


 _chart(periods,node){
  const s=this._s,cfg=this._model.cfg,data=evolutionData(this._current||[],node,s.dimension,periods,s,cfg,s.chartView||"monthly"),sign=bool(cfg.invertSign)?-1:1;
  this._chartDetails=[];this._chartSelected=null;
  const palette=["#315f7a","#956424","#5a7d43","#805d89","#267f83","#9a563f","#626ca1"],otherColor="#78857c",currentColor="#376f50",meanColor="#946114",budgetColor="#315f9b";
  const tabs='<div class="chart-views" role="group" aria-label="Visão do gráfico">'+[["monthly","Mensal"],["ytd","Acumulado YTD × ano anterior"],["dimension","Por dimensão"]].map(([id,label])=>'<button data-chart-view="'+id+'" aria-pressed="'+(data.view===id)+'" aria-label="Exibir gráfico '+esc(label)+'">'+esc(label)+'</button>').join("")+'</div>';
  let legends=[],note="",rawLines=[],values=[],barData=[];
  if(data.view==="monthly"){
   legends=[{label:"Realizado · barras",color:currentColor,symbol:"▰"},{label:"Média móvel · "+cfg.movingAverageWindow+" meses (início/lacunas: só meses com registro)",color:meanColor,symbol:"┄"}];
   rawLines.push({values:data.average.map(x=>x.value),color:meanColor,dash:"5 4"});
   if(activeMode(cfg)==="budget"){legends.push({label:"Orçado · linha",color:budgetColor,symbol:"━"});rawLines.push({values:data.rows.map(x=>x.budget),color:budgetColor,dash:""});}
   if(activeMode(cfg)==="months")legends.push({label:"Referência · contorno e rótulo",color:"#946114",symbol:"□"});
   legends.push({label:"Análise · contorno e rótulo",color:"#315f9b",symbol:"□"});
   barData=data.rows.map(x=>x.actual);
   values=[...barData,...rawLines.flatMap(x=>x.values)];
   note="Média móvel de "+cfg.movingAverageWindow+" meses: nos primeiros meses e nas lacunas, usa apenas os meses com registro disponíveis na janela. Meses sem registro de Realizado mantêm lacunas. Detalhes apresentam valores completos em reais.";
   this._chartDetails=data.rows.map((row,i)=>this._pl(row.period)+"\nRealizado: "+this._fmt(row.actual)+(activeMode(cfg)==="budget"?"\nOrçado: "+this._fmt(row.budget):"")+"\nMédia móvel: "+this._fmt(data.average[i].value)+" ("+data.average[i].usedCount+" de "+cfg.movingAverageWindow+" meses com registro na janela)");
  }else if(data.view==="ytd"){
   const year=s.b.slice(0,4),previous=String(Number(year)-1);
   legends=[{label:year+" · YTD Realizado · linha contínua",color:currentColor,symbol:"━"},{label:previous+" · YTD Realizado · linha tracejada",color:"#745b8f",symbol:"┄"}];
   rawLines=[{values:data.rows.map(x=>x.current.value),color:currentColor,dash:""},{values:data.rows.map(x=>x.previous.value),color:"#745b8f",dash:"5 4"}];values=rawLines.flatMap(x=>x.values);
   note="Janeiro até o mês de análise, independente do intervalo da matriz. Cada linha acumula desde janeiro de seu ano. Meses sem registro ficam como lacuna; acumulados parciais informam os meses ausentes no detalhe.";
   this._chartDetails=data.rows.map(row=>this._pl(row.period)+"\nYTD "+year+": "+this._fmt(row.current.value)+(row.current.value===null?" · Sem registro no mês":ytdNote(row.current)?" · "+ytdNote(row.current):"")+"\nYTD "+previous+" ("+this._pl(row.previousPeriod)+"): "+this._fmt(row.previous.value)+(row.previous.value===null?" · Sem registro no mês":ytdNote(row.previous)?" · "+ytdNote(row.previous):""));
  }else{
   legends=data.series.map((entry,i)=>({label:entry.index+" · "+entry.label,color:entry.other?otherColor:palette[i%palette.length],symbol:"▰"}));
   values=data.months.flatMap(month=>{let pos=0,neg=0;for(const part of month.parts){const value=(part.value??0)*sign;value>=0?pos+=value:neg+=value;}return[pos/sign,neg/sign];});
   note="Empilhamento do Realizado: top "+cfg.chartTopN+" de "+F[s.dimension]+" por soma dos módulos mensais no intervalo, mais Outros. Positivos e negativos são empilhados separadamente. Números nas faixas correspondem à legenda. Materialidade não altera o gráfico.";
   this._chartDetails=data.months.map(month=>this._pl(month.period)+"\nTotal Realizado: "+this._fmt(month.total)+"\nComposição:\n"+month.parts.map(part=>part.index+" · "+part.label+": "+this._fmt(part.value)).join("\n"));
  }
  const legend='<ul class="chart-legend" aria-label="Legenda do gráfico">'+legends.map(x=>'<li><span class="legend-symbol" style="color:'+x.color+'" aria-hidden="true">'+x.symbol+'</span>'+esc(x.label)+'</li>').join("")+'</ul>';
  const detail='<div class="chart-detail" role="status" aria-live="polite" hidden></div>';
  if(!data.periods.length||!values.some(Number.isFinite))return tabs+legend+'<p class="note">Sem registros comparáveis para esta visão.</p>'+detail+'<p class="note">'+esc(note)+'</p>';
  const transformed=values.filter(Number.isFinite).map(v=>v*sign),rawLo=Math.min(0,...transformed),rawHi=Math.max(0,...transformed),padding=(rawHi-rawLo||1)*0.06,lo=rawLo<0?rawLo-padding:0,hi=rawHi>0?rawHi+padding:rawLo<0?0:1,span=hi-lo||1;
  const step=90,left=135,width=left+data.periods.length*step+25,barWidth=46,x=i=>left+i*step+step/2,y=value=>260-(value-lo)/span*205;
  const ticks=Array.from({length:7},(_,i)=>lo+span*i/6);
  const axis=ticks.map(value=>'<g data-axis-tick="true"><line x1="'+left+'" x2="'+(width-15)+'" y1="'+y(value)+'" y2="'+y(value)+'" stroke="#e0e8e2"/><text x="'+(left-10)+'" y="'+(y(value)+4)+'" text-anchor="end" font-size="11" fill="#596f60">'+esc(abbreviatedMoney(value))+'</text></g>').join("")+'<line x1="'+left+'" x2="'+(width-15)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#405d4b" stroke-width="1.5"/>';
  const line=(entry)=>{
   const segments=[];let points=[];
   entry.values.forEach((value,i)=>{if(!Number.isFinite(value)){if(points.length)segments.push(points);points=[];}else points.push(x(i)+","+y(value*sign));});if(points.length)segments.push(points);
   return segments.filter(p=>p.length>1).map(points=>'<polyline pointer-events="none" fill="none" stroke="'+entry.color+'" stroke-width="2.5" '+(entry.dash?'stroke-dasharray="'+entry.dash+'" ':"")+'points="'+points.join(" ")+'"/>').join("");
  };
  const bars=data.periods.map((p,i)=>{
   let content="",hasData=false;
   const reference=data.view==="monthly"&&activeMode(cfg)==="months"&&p===s.a,analysis=data.view==="monthly"&&p===s.b;
   if(data.view==="monthly"){
    const value=barData[i];if(Number.isFinite(value)){hasData=true;const a=y(0),b=y(value*sign);content+='<rect class="monthly-bar" data-value="'+value+'" x="'+(x(i)-barWidth/2)+'" y="'+Math.min(a,b)+'" width="'+barWidth+'" height="'+Math.max(2,Math.abs(a-b))+'" fill="'+currentColor+'"'+(analysis||reference?' stroke="'+(analysis?"#315f9b":"#946114")+'" stroke-width="3"':"")+'/>';}
    if(reference||analysis)content+='<text x="'+x(i)+'" y="28" text-anchor="middle" font-size="10" fill="'+(analysis?"#315f9b":"#946114")+'">'+(reference&&analysis?"Ref. + análise":reference?"Referência":"Análise")+'</text>';
   }else if(data.view==="dimension"){
    const month=data.months[i];hasData=month.total!==null;let positive=0,negative=0;
    for(let j=0;j<month.parts.length;j++){const part=month.parts[j];if(part.value===null)continue;const value=part.value*sign,start=value>=0?positive:negative,end=start+value;value>=0?positive=end:negative=end;
     if(value===0)continue;const a=y(start),b=y(end),height=Math.abs(a-b),color=part.id===null?otherColor:palette[j%palette.length];
     content+='<rect data-stack-part="'+part.index+'" data-value="'+part.value+'" x="'+(x(i)-barWidth/2)+'" y="'+Math.min(a,b)+'" width="'+barWidth+'" height="'+height+'" fill="'+color+'"/>'+(height>=16?'<text x="'+x(i)+'" y="'+((a+b)/2+4)+'" text-anchor="middle" font-size="10" fill="#fff">'+part.index+'</text>':"");
    }
    if(hasData&&month.parts.every(part=>part.value===null||part.value===0))content+='<line x1="'+(x(i)-barWidth/2)+'" x2="'+(x(i)+barWidth/2)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="'+currentColor+'" stroke-width="3"/>';
   }
   for(const entry of rawLines){const value=entry.values[i];if(Number.isFinite(value)){hasData=true;content+='<circle cx="'+x(i)+'" cy="'+y(value*sign)+'" r="4" fill="'+entry.color+'" stroke="#fff" stroke-width="1"/>';}}
   const axisLabel='<text x="'+x(i)+'" y="291" text-anchor="middle" font-size="10" fill="#596f60">'+esc(this._pl(p))+'</text>';
   if(!hasData)return axisLabel;
   return'<g class="chart-point" data-chart-point="'+i+'" role="button" tabindex="0" aria-pressed="false" aria-label="'+esc(this._chartDetails[i]+". Mostrar ou fechar detalhes.")+'"><rect class="chart-hit" x="'+(x(i)-step/2+3)+'" y="37" width="'+(step-6)+'" height="235" fill="transparent"/>'+content+'</g>'+axisLabel;
  }).join("");
  const svg='<div class="evolution-scroll"><svg class="evolution-svg" style="min-width:'+Math.max(600,width)+'px" viewBox="0 0 '+width+' 310" role="group" aria-label="'+esc(title(s))+'">'+axis+bars+rawLines.map(line).join("")+'</svg></div>';
  return tabs+legend+svg+detail+'<p class="note">'+esc(note)+'</p>';
 }
 _showChartDetail(index){
  const text=this._chartDetails?.[index],box=this._root.querySelector(".chart-detail");if(text==null||!box)return;
  const closing=this._chartSelected===index;this._chartSelected=closing?null:index;box.hidden=closing;box.textContent=closing?"":text;
  this._root.querySelectorAll?.("[data-chart-point]").forEach(el=>el.setAttribute("aria-pressed",!closing&&Number(el.dataset.chartPoint)===index?"true":"false"));
 }

 _details(){
  const s=this._s,list=detailRecords(filter(this._current,s.detailFilters),s,this._model.cfg),columns=ALL.filter(k=>this._model.aliases[k]),labels={...F,history:"Histórico",document:"Documento",lineItem:"Item"};s.offset=Math.min(s.offset,Math.max(0,Math.floor((list.length-1)/100)*100));
  return'<section class="panel" style="margin-top:14px"><div class="wraphead"><h2>Registros da comparação'+(s.detailFilters.length?' · '+esc(s.detailFilters.map(f=>f.label).join(" / ")):"")+'</h2><button data-action="close-details">Fechar</button></div><p class="note">O histórico pode se repetir. Documento e item precisam estar no modelo para distinguir lançamentos. '+list.length+' registros.</p><div class="list"><table><thead><tr><th>Mês</th>'+columns.map(k=>'<th>'+esc(labels[k])+'</th>').join("")+(this._model.cfg.budgetMember?'<th>Versão</th>':"")+'<th>Valor (R$)</th></tr></thead><tbody>'+list.slice(s.offset,s.offset+100).map(r=>'<tr><td>'+esc(this._pl(r.period))+'</td>'+columns.map(k=>'<td>'+esc(r[k].all?"Total da dimensão":r[k].label)+'</td>').join("")+(this._model.cfg.budgetMember?'<td title="'+esc(r.scenario)+'">'+(recordRole(r)==="budget"?"Orçado":"Realizado")+'</td>':"")+'<td>'+this._fmt(r.value)+'</td></tr>').join("")+'</tbody></table></div><div class="pager"><button data-action="prev-detail" '+(s.offset===0?"disabled":"")+'>Anterior</button><span>'+(list.length?s.offset+1:0)+'–'+Math.min(list.length,s.offset+100)+' / '+list.length+'</span><button data-action="next-detail" '+(s.offset+100>=list.length?"disabled":"")+'>Próximo</button></div></section>';
 }
 _change(e){const el=e.target;
  if(el.dataset.filterOption){const field=el.dataset.filterOption,id=el.dataset.filterId,ids=new Set(selectionIds(this._s.filters[field]));el.checked?ids.add(id):ids.delete(id);changeFilter(this._s,field,[...ids]);this._render();this._focusCombo("option",id);return;}
  const k=el.dataset.control;if(!k)return;
  if(["materialityMinValue","materialityMinPercent"].includes(k)){try{thresholdValue(el.value);el.setCustomValidity?.("");}catch(error){el.setCustomValidity?.(error.message);el.reportValidity?.();return;}}const s=this._s;if(k.startsWith("filter:"))changeFilter(s,k.slice(7),el.value===""?null:JSON.parse(el.value));else{s[k]=el.value;if(k==="dimension"){s.focus=s.dimension;s.expanded.clear();s.details=false;s.limit=100;}if(k==="next")s.expanded.clear();}if(k==="from"&&s.from>s.to)s.to=s.from;if(k==="to"&&s.to<s.from)s.from=s.to;s.offset=0;this._render();if(["dimension","next"].includes(k)&&s[k]&&this._needs(s[k]))this._load(s[k]);}
 _click(e){
  if(this._comboClick(e))return;
  const view=e.target.closest?.("[data-chart-view]");if(view){this._s.chartView=view.dataset.chartView;this._render();this._root.querySelector('[data-chart-view="'+this._s.chartView+'"]')?.focus?.();return;}
  const chart=e.target.closest?.("[data-chart-point]");if(chart){this._showChartDetail(Number(chart.dataset.chartPoint));return;}
  const bridge=e.target.closest?.("[data-bridge]");let el;
  if(bridge){const index=Number(bridge.dataset.bridge),item=this._bridgeItems?.[index],touch=!e.bridgeKeyboard&&["touch","pen"].includes(this._bridgePointer);this._bridgePointer="";if(!item)return;this._showBridgeDetail(index);if(touch||item.action===null)return;el={dataset:{explore:String(item.action)}};}
  else el=e.target.closest("button");if(!el)return;const d=el.dataset,s=this._s;
  if(d.page){switchPage(s,d.page);this._render();if(this._needs(d.page))this._load(d.page);return;}
  if(d.load){this._load(d.load,true);return;}
  if(d.bread!==undefined){s.path=s.path.slice(0,+d.bread+1);s.focus=s.path.at(-1)?.field||s.page;s.dimension=this._model.available.find(k=>!s.path.some(f=>f.field===k))||s.page;s.expanded.clear();s.details=false;}
  else if(d.expand!==undefined){const a=this._actions[+d.expand],f=a.filters.at(-1),key=JSON.stringify([f.field,f.id]);s.expanded.has(key)?s.expanded.delete(key):s.expanded.add(key);this._render();if(s.next&&this._needs(s.next))this._load(s.next);return;}
  else if(d.explore!==undefined){const a=this._actions[+d.explore],path=[...s.path,...a.filters],next=this._model.available.filter(k=>!path.some(f=>f.field===k));s.focus=a.filters.at(-1).field;if(!next.length){s.details=true;s.detailFilters=a.filters;s.offset=0;}else{s.path=path;s.dimension=next.includes(a.next)?a.next:next[0];s.expanded.clear();s.details=false;s.limit=100;}}
  else if(d.detail!==undefined){s.details=true;s.detailFilters=this._actions[+d.detail].filters;s.offset=0;}
  else switch(d.action){case"home":s.path=[];s.dimension=s.page;s.focus=s.page;s.expanded.clear();s.details=false;break;case"clear":this._closeCombo(false);s.filters={};s.path=[];s.query="";s.materialityMinValue="";s.materialityMinPercent="";s.materialityMode="and";s.dimension=s.page;s.focus=s.page;s.expanded.clear();s.details=false;break;case"details":s.details=true;s.detailFilters=[];s.offset=0;break;case"close-details":s.details=false;break;case"prev-detail":s.offset=Math.max(0,s.offset-100);break;case"next-detail":s.offset+=100;break;case"more":s.limit+=100;break;case"csv":this._export();return;default:return;}
  this._render();if(this._needs(s.dimension))this._load(s.dimension);
 }
 _export(){
  const s=this._s,periods=this._visiblePeriods||[],contents=csvRows(this._matrixRows||[],this._totalNode||scenarioSeries(this._current||[]),periods,s,this._model.cfg,p=>this._pl(p));
  const blob=new Blob([contents],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="GA_"+s.page+"_"+s.b+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
}
if(!customElements.get("ga-explorer"))customElements.define("ga-explorer",Explorer);
})();
