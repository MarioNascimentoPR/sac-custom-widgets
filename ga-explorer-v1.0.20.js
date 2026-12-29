/* G&A Explorer 1.0.20 — Yuri Souza.
   Scope follows the selected indicator and the rows delivered by SAC.
   Reference: Executive Budget Engine, evo-ga-table-drilldown.js, sourceFacts. */
(function(){
"use strict";
const F={executiveClass:"Classificação executiva",executive:"Resumo executivo",group:"Grupo de conta",account:"Conta",costCenter:"Centro de custo",supplier:"Fornecedor",product:"Produto",history:"Histórico"},K=["group","account","costCenter","supplier"],COORDS=[...K,"product","executiveClass"],GROUPABLE=[...K,"product","history","executiveClass"],ALL=[...GROUPABLE,"document","lineItem"];
const NAV=["executive",...K];
const D={executiveClass:"",segregatedGroups:["IFRS 16","Outros","PBA","Rateios","Contingências & Honorarios de Exito","Consórcio Ñ Operado"],group:"g4_O",account:"Conta",costCenter:"Centro de Custo",supplier:"Fornecedor",product:"Produto",supplierTolerancePercent:20,supplierMinValue:5000,supplierExcludedGroups:"Pessoal",executiveTopN:5,executiveTrendPercent:5,executiveDriverDimension:"costCenter",history:"Item Texto",document:"",lineItem:"",period:"",scenario:"",measureDimension:"",sourceAccount:"",valueAlias:"",measureToken:"",actualMember:"",budgetMember:"",compareMode:"months",rankSize:8,bridgeDrivers:6,showVariationShare:false,movingAverageWindow:3,chartTopN:5,materialityMinValue:"",materialityMinPercent:"",materialityMode:"and",scale:"unit",decimals:2,invertSign:false,deltaPolarity:"neutral",currencyLabel:"BRL",autoAccountDetail:true,gaCostCenters:""};
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9@]/g,"");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bool=v=>v===true||v==="true";
function config(v){if(typeof v==="string"){try{v=JSON.parse(v||"{}");}catch(_){throw Error("Configuração JSON inválida.");}}return{...D,...(v&&typeof v==="object"&&!Array.isArray(v)?v:{}),segregatedGroups:groupExclusionList(v?.segregatedGroups===undefined?D.segregatedGroups:v.segregatedGroups),compareMode:v?.compareMode==="budget"?"budget":"months",rankSize:positiveInt(v?.rankSize,8),executiveTopN:positiveInt(v?.executiveTopN,5),executiveTrendPercent:thresholdValue(v?.executiveTrendPercent)??5,executiveDriverDimension:["group","account","costCenter","executiveClass"].includes(v?.executiveDriverDimension)?v.executiveDriverDimension:"costCenter",bridgeDrivers:positiveInt(v?.bridgeDrivers,6),showVariationShare:bool(v?.showVariationShare),movingAverageWindow:positiveInt(v?.movingAverageWindow,3),chartTopN:positiveInt(v?.chartTopN,5),supplierTolerancePercent:thresholdValue(v?.supplierTolerancePercent)??20,supplierMinValue:thresholdValue(v?.supplierMinValue)??5000,supplierExcludedGroups:groupExclusionList(v?.supplierExcludedGroups===undefined?D.supplierExcludedGroups:v.supplierExcludedGroups),materialityMinValue:thresholdValue(v?.materialityMinValue)??"",materialityMinPercent:thresholdValue(v?.materialityMinPercent)??"",materialityMode:v?.materialityMode==="or"?"or":"and",scale:"unit",decimals:2};}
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
 // Only suppress explicit totals when detail shares every unaggregated
 // coordinate, including Produto, Histórico, Documento and Item.
 const coordinates=ALL,mask=r=>coordinates.reduce((n,k,i)=>n|(r[k]?.all?1<<i:0),0),tagged=records.map(r=>({r,m:mask(r)})),masks=[...new Set(tagged.map(x=>x.m))].filter(Boolean),remove=new Set();
 for(const totalMask of masks){
  const signature=r=>JSON.stringify([recordRole(r),r.scenario??"",r.period,...coordinates.filter((k,i)=>!(totalMask&(1<<i))).map(k=>r[k]?.id??"")]);
  const details=new Set(tagged.filter(x=>x.m!==totalMask&&(x.m&totalMask)===x.m).map(x=>signature(x.r)));
  for(const entry of tagged)if(entry.m===totalMask&&details.has(signature(entry.r)))remove.add(entry.r);
 }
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
 const aliases={executiveClass:resolve(cfg.executiveClass,["DIMENSAOCALCULADA","CLASSIFICACAOEXECUTIVA","CLASSIFICACAOGA"]),group:resolve(cfg.group,["G4O"]),account:resolve(cfg.account,["CONTA"]),costCenter:resolve(cfg.costCenter,["CENTRODECUSTO","CENTROCUSTO","COSTCENTER"]),supplier:resolve(cfg.supplier,["FORNECEDOR"]),product:optionalResolve(cfg.product,["PRODUTO"]),history:optionalResolve(cfg.history,["ITEMTEXTO"]),document:resolve(cfg.document),lineItem:resolve(cfg.lineItem),period:resolve(cfg.period,["DATA","DATE","PERIODO","PERIOD","TIME","CALMONTH"],true),scenario:resolve(cfg.scenario,["VERSAO","VERSION","SCENARIO","CENARIO","CATEGORY"]),measureDimension:resolve(cfg.measureDimension,["@MEASUREDIMENSION","MEASURE","MEASURES","MEDIDA","MEDIDAS"])};
 cfg._hasExecutiveClass=Boolean(aliases.executiveClass);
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
 cfg._periodCoverage={actual:[...new Set(scoped.filter(r=>recordRole(r)==="actual").map(r=>r.period))],budget:[...new Set(scoped.filter(r=>recordRole(r)==="budget").map(r=>r.period))]};
 return{cfg,records:visibleRecords,periods:[...new Set(scoped.map(r=>r.period))].sort(),aliases,dimIds,available:GROUPABLE.filter(k=>aliases[k]),sourceLabel:String(am[source]?.description||am[source]?.label||source||valueAlias),scenario,budgetScenario,budgetConfigured:Boolean(cfg.budgetMember),hasBudget:Boolean(budgetScenario),budgetError,actualPeriods:[...new Set(scoped.filter(r=>recordRole(r)==="actual").map(r=>r.period))].sort(),budgetPeriods:[...new Set(scoped.filter(r=>recordRole(r)==="budget").map(r=>r.period))].sort(),measure,skipped,suppressed:clean.suppressed,manualScope:allowed.length>0};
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

function movementComparison(a,b,options={}){
 const original=compare(a,b);
 if(options.allowBase!==false&&!Number.isFinite(a)&&Number.isFinite(b)){
  return{...original,delta:b,pct:null,status:b===0?"Sem movimento":(options.baseStatus||"Movimento sem base"),effectiveA:0,effectiveB:b,newMovement:b!==0,inferredBase:true};
 }
 if(options.allowAnalysis===true&&Number.isFinite(a)&&!Number.isFinite(b)){
  return{...original,delta:-a,pct:a===0?null:-100,status:a===0?"Sem movimento":"Sem movimento no mês de análise",effectiveA:a,effectiveB:0,noMovementAnalysis:a!==0,inferredAnalysis:true};
 }
 return original;
}
function comparisonCoverage(cfg,role,p){
 return Array.isArray(cfg._periodCoverage?.[role])&&cfg._periodCoverage[role].includes(p);
}
function comparisonFor(node,state,cfg){
 if(activeMode(cfg)==="budget")return movementComparison(periodValue(node.budgetMonths,state.b),periodValue(node.months,state.b),{allowBase:comparisonCoverage(cfg,"budget",state.b),allowAnalysis:comparisonCoverage(cfg,"actual",state.b),baseStatus:"Não orçado no mês"});
 return movementComparison(periodValue(node.months,state.a),periodValue(node.months,state.b),{allowBase:true,allowAnalysis:comparisonCoverage(cfg,"actual",state.b)});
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
 const entries=items.map(item=>{const c=comparisonFor(item,state,cfg);return{item,delta:c.delta,direction:expenseDirection(c.delta,cfg),share:variationShare(c.delta,comparison.delta),comparison:c};});
 const incompleteCount=entries.filter(x=>!Number.isFinite(x.delta)).length,newMovementCount=entries.filter(x=>x.comparison.newMovement).length,noMovementAnalysisCount=entries.filter(x=>x.comparison.noMovementAnalysis).length;
 const effectiveA=comparison.effectiveA??comparison.a,effectiveB=comparison.effectiveB??comparison.b;
 const comparable=entries.filter(x=>Number.isFinite(x.delta)).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.item.label.localeCompare(b.item.label,"pt-BR"));
 const eligible=new Set(eligibleItems.map(x=>x.id));
 const drivers=comparable.filter(x=>x.delta!==0&&eligible.has(x.item.id)).slice(0,positiveInt(cfg.bridgeDrivers,6));
 const selected=new Set(drivers),remaining=comparable.filter(x=>!selected.has(x));
 const others=remaining.reduce((sum,x)=>sum+x.delta,0);
 if(!Number.isFinite(effectiveA)||!Number.isFinite(effectiveB))return{available:false,comparison,drivers,remaining,others,incompleteCount,difference:null,closed:false,segments:[]};
 let running=effectiveA;
 const segments=[{kind:"base",label:activeMode(cfg)==="budget"?"Orçado":comparison.inferredBase?"Base sem movimento":"Mês de referência",start:0,end:effectiveA,value:effectiveA,direction:"total",share:{value:null,status:"Total inicial"}}];
 for(const entry of drivers){const start=running;running+=entry.delta;segments.push({...entry,kind:"driver",label:entry.item.label,start,end:running,value:entry.delta});}
 const start=running;running+=others;
 segments.push({kind:"others",label:"Outros",start,end:running,value:others,direction:expenseDirection(others,cfg),share:variationShare(others,comparison.delta)});
 const difference=effectiveB-running;
 segments.push({kind:"final",label:activeMode(cfg)==="budget"?"Realizado":"Mês de análise",start:0,end:effectiveB,value:effectiveB,direction:"total",share:{value:null,status:"Total final"}});
 return{available:true,comparison,drivers,remaining,others,incompleteCount,newMovementCount,noMovementAnalysisCount,difference,closed:difference===0,segments,explainedDelta:comparable.reduce((sum,x)=>sum+x.delta,0)};
}

function thresholdValue(value){
 if(value==null||String(value).trim()==="")return null;
 const number=Number(value);if(!Number.isFinite(number)||number<0)throw Error("Materialidade deve ser um número não negativo.");
 return number;
}
function materialityFor(item,state,cfg){
 const c=comparisonFor(item,state,cfg),valueLimit=thresholdValue(cfg.materialityMinValue),pctLimit=thresholdValue(cfg.materialityMinPercent);
 const baseZero=(c.a===0||c.inferredBase===true)&&Number.isFinite(c.b),tests=[];
 if(!Number.isFinite(c.delta))return{visible:true,baseZero,comparison:c,status:c.status};
 if(valueLimit!==null)tests.push(Math.abs(c.delta)>=valueLimit);
 // Base zero has no percentage denominator: only the value criterion applies.
 if(pctLimit!==null&&Number.isFinite(c.pct))tests.push(Math.abs(c.pct)>=pctLimit);
 const visible=!tests.length||(cfg.materialityMode==="or"?tests.some(Boolean):tests.every(Boolean));
 return{visible,baseZero,comparison:c,status:c.inferredBase?c.status:baseZero?"Base zero":c.status};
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

const SUPPLIER_SIGNALS={normal:"Dentro do padrão",high:"Acima do padrão",low:"Abaixo do padrão",new:"Novo no histórico disponível",reactivated:"Reativado",limited:"Base insuficiente",missing:"Sem registro no mês",zero:"Sem gasto no mês",credit:"Crédito / estorno"};
function median(values){if(!values.length)return null;const sorted=values.slice().sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;}
function supplierBehavior(node,analysisPeriod,cfg){
 const sign=bool(cfg.invertSign)?-1:1,shown=p=>{const value=periodValue(node.months,p);return value===null?null:value*sign;},window=Array.from({length:6},(_,i)=>monthShift(analysisPeriod,i-6)),positive=window.map(shown).filter(v=>Number.isFinite(v)&&v>0),current=shown(analysisPeriod),center=median(positive),mad=center===null?null:median(positive.map(v=>Math.abs(v-center))),enough=positive.length>=3;
 const tolerance=thresholdValue(cfg.supplierTolerancePercent)??20,minimum=thresholdValue(cfg.supplierMinValue)??5000,limit=center===null?null:Math.max(center*tolerance/100,2*mad,minimum),priorPositive=[...node.months].some(([p,v])=>p<window[0]&&v*sign>0);
 const coverage=cfg._periodCoverage?.actual,completeWindow=!Array.isArray(coverage)||window.every(p=>coverage.includes(p));
 let code="normal";
 if(current===null)code="missing";else if(current===0)code="zero";else if(current<0)code="credit";else if(!positive.length)code=priorPositive?(completeWindow?"reactivated":"limited"):"new";else if(!enough)code="limited";else if(current>center+limit)code="high";else if(current<Math.max(0,center-limit))code="low";
 const last=[monthShift(analysisPeriod,-2),monthShift(analysisPeriod,-1),analysisPeriod].map(shown);let trend="Sem tendência forte";
 if(last.some(v=>v===null||v<=0))trend="Sem sequência";else{const first=(last[1]-last[0])/last[0],second=(last[2]-last[1])/last[1],delta=last[2]-last[0],pct=delta/last[0];if(first>=.05&&second>=.05&&pct>=.15&&delta>=5000)trend="Alta recorrente";else if(first<=-.05&&second<=-.05&&pct<=-.15&&delta<=-5000)trend="Queda recorrente";}
 const baseline=enough?center:null,comparable=enough&&current!==null&&current>=0,deviation=comparable?current-center:null;
 return{code,label:SUPPLIER_SIGNALS[code],current,baseline,mad:enough?mad:null,limit:enough?limit:null,lower:enough?Math.max(0,center-limit):null,upper:enough?center+limit:null,deviation,deviationPct:comparable&&center>0?deviation/center*100:null,months:positive.length,window,trend,attention:["high","new","reactivated"].includes(code)||trend==="Alta recorrente"};
}
function supplierPeriodItems(records,periods){return aggregate(records,"supplier",periods).filter(g=>periods.some(p=>g.months.has(p)&&g.months.get(p)!==0));}


function tableColumns(periods,state,cfg,label=p=>p){
 const budget=activeMode(cfg)==="budget";
 const columns=periods.map(p=>({key:"month:"+p,label:label(p),kind:"money",period:p}));
 columns.push({key:"total",label:"Total exibido",kind:"money"},{key:"base",label:(budget?"Orçado ":"Ref. ")+label(budget?state.b:state.a),kind:"money"},{key:"analysis",label:(budget?"Realizado ":"Análise ")+label(state.b),kind:"money"},{key:"delta",label:"Δ absoluto",kind:"money"},{key:"pct",label:"Δ %",kind:"percent"},{key:"ytdActual",label:"YTD",kind:"money"});
 if(bool(cfg.showVariationShare))columns.splice(periods.length+5,0,{key:"share",label:"% da variação",kind:"share"});
 if(cfg.budgetMember)columns.push({key:"ytdBudget",label:"YTD Orçado",kind:"money"},{key:"ytdDelta",label:"Δ YTD",kind:"money"});
 if(state.dimension==="history"||state.next==="history")columns.push({key:"activeMonths",label:"Meses com lançamento",kind:"count"});
 if(state.page==="supplier"&&state.dimension==="supplier"){columns.unshift({key:"supplierSignal",label:"Sinal · "+label(state.b),kind:"text"},{key:"supplierTrend",label:"Tendência",kind:"text"});columns.push({key:"supplierPattern",label:"Padrão mensal (6m)",kind:"money"},{key:"supplierDeviation",label:"Desvio do padrão R$",kind:"money"},{key:"supplierDeviationPct",label:"Desvio do padrão %",kind:"share"});}
 return columns;
}
function tableValues(node,periods,state,cfg,totalDelta=null){
 const metrics=contextMetrics(node,periods,state,cfg),c=metrics.comparison;
 const values=[...periods.map(p=>periodValue(node.months,p)),metrics.total,c.a,c.b,c.delta,c.pct,metrics.ytdActual.value];
 if(bool(cfg.showVariationShare))values.splice(periods.length+5,0,variationShare(c.delta,totalDelta).value);
 if(cfg.budgetMember)values.push(metrics.ytdBudget.value,metrics.ytdComparison.delta);
 if(state.dimension==="history"||state.next==="history")values.push(node.dimension==="history"||!node.dimension&&state.dimension==="history"?monthsWithMovement(node,periods):null);
 if(state.page==="supplier"&&state.dimension==="supplier"){
  const b=node.dimension==="supplier"?supplierBehavior(node,state.b,cfg):null,sign=bool(cfg.invertSign)?-1:1;
  values.unshift(b?.label??null,b?.trend??null);values.push(b?.baseline==null?null:b.baseline*sign,b?.deviation==null?null:b.deviation*sign,b?.deviationPct??null);
 }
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
  rows.push([safe(item.label),...data.values.map((value,i)=>columns[i].kind==="text"?safe(String(value??"-")):columns[i].kind==="count"?(value===null?"—":String(value)):money(value,columns[i].kind==="share"?false:cfg.invertSign,["percent","share"].includes(columns[i].kind)))]);
 }
 return"\uFEFF"+rows.map(row=>row.map(quote).join(";")).join("\r\n");
}
function money(v,invert=false,pct=false){if(v==null)return"—";return(v*(bool(invert)?-1:1)).toLocaleString("pt-BR",{minimumFractionDigits:pct?1:2,maximumFractionDigits:pct?1:2}).replace(/\./g," ")+(pct?"%":"");}
function switchPage(s,k){if(k==="executive"){for(const f of s.path)s.filters[f.field]=selectionIds(f.id);s.path=[];s.page="executive";s.dimension="group";s.focus="group";s.next="account";s.expanded.clear();s.details=false;s.limit=100;return;}for(const f of s.path)s.filters[f.field]=selectionIds(f.id);s.path=[];if(k!=="supplier")delete s.filters.product;s.supplierSignal="";s.page=k;s.dimension=k;s.focus=k;s.next=k==="group"?"account":k==="supplier"?"product":k==="account"?"costCenter":"account";s.expanded.clear();s.details=false;s.limit=100;}
function changeFilter(s,k,values){
 const ids=selectionIds(values);if(ids.length)s.filters[k]=ids;else delete s.filters[k];
 if(k==="group"){delete s.filters.account;delete s.filters.costCenter;delete s.filters.supplier;s.path=[];}
 else{s.path=s.path.filter(f=>f.field!==k);if(k==="account"){delete s.filters.costCenter;delete s.filters.supplier;}}
 if(K.includes(k))delete s.filters.history;if(["group","account"].includes(k))delete s.filters.product;
 s.focus=k;s.expanded.clear();s.details=false;s.limit=100;
}
const title=s=>{const key=s.focus||s.dimension,count=s.path?.some(f=>f.field===key)?0:selectionIds(s.filters?.[key]).length;return({group:"Evolução do grupo de contas",account:"Evolução da conta",costCenter:"Evolução do centro de custo",supplier:"Evolução do fornecedor",history:"Evolução do histórico"}[key]||"Evolução do G&A")+(count>1?" · "+count+" selecionados":"");};


function chartLayout(available,count){
 const width=Math.max(180,Math.round(Number(available)||640)),height=width<420?254:width<900?284:310;
 const left=width<420?58:76,right=18,top=34,bottom=height-48,n=Math.max(1,count),step=(width-left-right)/n;
 const slots=Math.max(1,Math.min(count,Math.floor((width-left-right)/68))),labels=[];
 for(let i=0;i<slots;i++)labels.push(slots===1?Math.floor((count-1)/2):Math.round(i*(count-1)/(slots-1)));
 return{width,height,left,right,top,bottom,step,barWidth:Math.max(1,Math.min(52,step*0.58)),labels,tickCount:width<420?5:6};
}
function bridgeLayout(available,count){
 const width=Math.max(180,Math.round(Number(available)||640)),height=286,left=76,right=20,n=Math.max(1,count),step=(width-left-right)/n;
 return{width,height,left,right,step,top:42,bottom:height-70,barWidth:Math.max(12,Math.min(64,step*0.5)),compact:width<620||step<100};
}


function budgetKpis(node,period,cfg){
 const previousPeriod=monthShift(period,-1),sign=bool(cfg.invertSign)?-1:1,display=value=>Number.isFinite(value)?value*sign:null;
 const actual=periodValue(node.months,period),previousActual=periodValue(node.months,previousPeriod);
 const budget=cfg.budgetMember?periodValue(node.budgetMonths,period):null,previousBudget=cfg.budgetMember?periodValue(node.budgetMonths,previousPeriod):null;
 const budgetCfg={...cfg,compareMode:"budget"};
 const comparison=cfg.budgetMember?comparisonFor(node,{a:period,b:period},budgetCfg):compare(null,actual),previousComparison=cfg.budgetMember?comparisonFor(node,{a:previousPeriod,b:previousPeriod},budgetCfg):compare(null,previousActual);
 const rawActualMoM=comparisonFor(node,{a:previousPeriod,b:period},{...cfg,compareMode:"months"});
 const shown=c=>({...c,a:display(c.a),b:display(c.b),delta:display(c.delta),pct:Number.isFinite(c.pct)?c.pct*sign:null});
 const actualMoM=shown(rawActualMoM),budgetMoM=compare(display(previousBudget),display(budget)),deviationMoM=compare(display(previousComparison.delta),display(comparison.delta)),shownDelta=display(comparison.delta);
 let status;
 if(!cfg.budgetMember)status="Orçado não configurado";
 else if(comparison.newMovement)status="Não orçado";
 else if(!Number.isFinite(shownDelta))status="Sem comparação";
 else if(shownDelta===0)status="Em linha";
 else if(shownDelta<0)status=cfg.deltaPolarity==="higher_better"?"Abaixo do orçado":"Saving";
 else status="Acima do orçado";
 return{period,previousPeriod,actual,budget,delta:comparison.delta,pct:Number.isFinite(comparison.pct)?comparison.pct*sign:null,actualMoM,budgetMoM,deviationMoM,status,budgetConfigured:Boolean(cfg.budgetMember),comparison};
}


function movementLabel(comparison,cfg){
 if(comparison.newMovement)return activeMode(cfg)==="budget"?"Não orçado":"Movimento sem base";
 if(comparison.noMovementAnalysis)return"Sem movimento na análise";
 if(comparison.a===0&&Number.isFinite(comparison.b))return"Base zero";
 return"";
}


function sortTableItems(items,periods,state,cfg,totalDelta=null){
 const sort=state.tableSort,columns=tableColumns(periods,state,cfg),index=sort?columns.findIndex(column=>column.key===sort.key):-1;
 if(index<0||!["money","percent","share","count","text"].includes(columns[index].kind))return items.slice();
 const column=columns[index],sign=column.kind==="share"||column.kind==="count"||column.kind==="text"?1:bool(cfg.invertSign)?-1:1,direction=sort.direction==="desc"?-1:1;
 const rows=items.map((item,position)=>{const raw=tableValues(item,periods,state,cfg,totalDelta).values[index];return{item,position,value:column.kind==="text"?(raw==null?null:String(raw)):Number.isFinite(raw)?raw*sign:null};});
 rows.sort((a,b)=>{
  if(a.value===null||b.value===null){if(a.value!==b.value)return a.value===null?1:-1;}
  else if(a.value!==b.value)return(column.kind==="text"?a.value.localeCompare(b.value,"pt-BR"):a.value-b.value)*direction;
  return String(a.item.label??"").localeCompare(String(b.item.label??""),"pt-BR",{numeric:true})||String(a.item.id??"").localeCompare(String(b.item.id??""),"pt-BR",{numeric:true})||a.position-b.position;
 });
 return rows.map(row=>row.item);
}

function groupExclusionList(value){
 if(value==null)return[];
 if(!Array.isArray(value)&&typeof value!=="string")throw Error("Grupos excluídos: informe nomes/códigos em uma lista ou texto, um por linha.");
 const entries=Array.isArray(value)?value:String(value).split(/[\r\n;]+/),seen=new Set();
 return entries.map(v=>{if(v==null)return"";if(!["string","number"].includes(typeof v))throw Error("Grupo excluído inválido: use nome ou código.");return String(v).trim();}).filter(v=>{const key=v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9@]/g,"");if(!key||seen.has(key))return false;seen.add(key);return true;});
}

function isPersonnelRecord(record){
 const group=record?.group;if(!group||group.all)return false;
 const id=String(group.id??""),leaf=id.match(/&\[([^\]]+)\]$/)?.[1];
 return [group.id,group.label,leaf].some(value=>norm(value)==="PESSOAL");
}
function excludedGroupMember(record,excluded){
 const group=record?.group;if(!group||group.all)return false;
 const leaf=String(group.id??"").match(/&\[([^\]]+)\]$/)?.[1];
 return [group.id,group.label,leaf].some(v=>v!=null&&excluded.has(norm(v)));
}
function isExcludedSupplierGroup(record,groups){return excludedGroupMember(record,new Set(groupExclusionList(groups).map(norm)));}
function supplierAnalysisRecords(records,groups=D.supplierExcludedGroups){
 const excluded=new Set(groupExclusionList(groups).map(norm));
 return excluded.size?records.filter(record=>!excludedGroupMember(record,excluded)):records.slice();
}

function executiveFilterIssues(records,filters){
 const tests=filters.map(f=>({field:f.field,ids:new Set(selectionIds(f.ids??f.id))})).filter(f=>f.ids.size),issues={};
 for(const role of ["actual","budget"]){const relevant=records.filter(r=>recordRole(r)===role&&tests.every(f=>r[f.field]?.all||f.ids.has(r[f.field]?.id)));const fields=tests.filter(f=>relevant.some(r=>r[f.field]?.all)).map(f=>F[f.field]||f.field);if(fields.length)issues[role]=(role==="budget"?"Orçado":"Realizado")+" agregado para o filtro de "+[...new Set(fields)].join(', ')+". Inclua o detalhe para comparar esse contexto.";}
 return issues;
}
function executiveWindow(node,periods,cfg,role="actual"){
 const map=role==="budget"?node.budgetMonths:node.months,coverage=cfg._periodCoverage?.[role]||[...(map?.keys?.()||[])],missing=periods.filter(p=>!coverage.includes(p)),reported=periods.filter(p=>map?.has(p)),raw=sumPeriods(map,periods),complete=periods.length>0&&missing.length===0;
 const issue=cfg._executiveCoverageIssues?.[role]||"";
 return{periods,missing,reported:reported.length,complete:complete&&!issue,issue,value:issue?null:raw===null&&complete?0:raw};
}
function executiveComparison(node,periods,cfg){
 const budget=Boolean(cfg.budgetMember),actual=executiveWindow(node,periods,cfg),basePeriods=budget?periods:periods.map(p=>monthShift(p,-12)),base=executiveWindow(node,basePeriods,cfg,budget?"budget":"actual"),available=actual.complete&&base.complete&&actual.value!==null&&base.value!==null,sign=bool(cfg.invertSign)?-1:1;
 const comparison=available?compare(base.value*sign,actual.value*sign):{a:base.value===null?null:base.value*sign,b:actual.value===null?null:actual.value*sign,delta:null,pct:null,status:actual.issue||base.issue||(!actual.complete?"Realizado com cobertura incompleta":budget?"Orçado com cobertura incompleta":"Sem cobertura do mesmo intervalo no ano anterior")};
 return{actual,base,basePeriods,basis:budget?"budget":"previousYear",available,...comparison,rawDelta:comparison.delta===null?null:comparison.delta*sign};
}
function executiveTrend(node,analysisPeriod,cfg){
 if(cfg._executiveCoverageIssues?.actual)return{label:"Base insuficiente",code:"missing",periods:[],used:0,delta:null,pct:null};
 const periods=Array.from({length:6},(_,i)=>monthShift(analysisPeriod,i-5)),sign=bool(cfg.invertSign)?-1:1,values=periods.map(p=>periodValue(node.months,p)),threshold=thresholdValue(cfg.executiveTrendPercent)??5;
 if(values.some(v=>v===null))return{label:"Base insuficiente",code:"missing",periods,used:values.filter(v=>v!==null).length,delta:null,pct:null};
 const shown=values.map(v=>v*sign),previous=shown.slice(0,3).reduce((a,b)=>a+b,0)/3,recent=shown.slice(3).reduce((a,b)=>a+b,0)/3,delta=recent-previous,pct=previous===0?null:delta/Math.abs(previous)*100;
 const code=pct===null?(delta===0?"stable":"new"):pct>threshold?"up":pct<-threshold?"down":"stable";
 return{label:{stable:"Estável",new:"Mudança sem base percentual",up:"Em alta",down:"Em queda"}[code],code,periods,used:6,previous,recent,delta,pct,threshold};
}
function executiveSupplierAssigned(member){
 if(!member||member.all)return false;
 const empty=new Set(["","#","SEMFORNECEDOR","SEMINFORMACAO","NAOATRIBUIDO","UNASSIGNED","NOTASSIGNED","NONE"]);
 return!empty.has(norm(member.id))&&!empty.has(norm(member.label));
}
function executiveSupplierSummary(records,periods,state,cfg){
 const actual=records.filter(r=>recordRole(r)==="actual"),exclusions=groupExclusionList(cfg.supplierExcludedGroups),sign=bool(cfg.invertSign)?-1:1;
 if(exclusions.length&&actual.some(r=>r.group?.all))return{available:false,reason:"Grupo de conta agregado: é necessário detalhar para aplicar as exclusões.",exclusions};
 const scoped=supplierAnalysisRecords(actual,exclusions);
 if(scoped.some(r=>r.supplier?.all))return{available:false,reason:"O SAC retornou fornecedores agregados. Carregue o detalhe para avaliar concentração e sinais.",exclusions};
 const items=supplierPeriodItems(scoped,periods),identified=items.filter(g=>executiveSupplierAssigned({id:g.id,label:g.label,all:false})),positive=identified.filter(g=>g.total*sign>0).sort((a,b)=>b.total*sign-a.total*sign||a.label.localeCompare(b.label,"pt-BR")),allPositive=items.reduce((n,g)=>n+Math.max(0,g.total*sign),0),total=sumPeriods(scenarioSeries(scoped).months,periods),missing=items.filter(g=>!executiveSupplierAssigned({id:g.id,label:g.label,all:false})).reduce((n,g)=>n+g.total*sign,0);
 const behaviors=aggregate(scoped,"supplier",periods).filter(g=>executiveSupplierAssigned({id:g.id,label:g.label,all:false})&&periodValue(g.months,state.b)!==null).map(item=>({item,behavior:supplierBehavior(item,state.b,cfg)})),alerts=behaviors.filter(e=>e.behavior.attention).sort((a,b)=>Math.abs(b.behavior.deviation??b.behavior.current??0)-Math.abs(a.behavior.deviation??a.behavior.current??0)),newItems=behaviors.filter(e=>["new","reactivated"].includes(e.behavior.code));
 const top=positive.slice(0,positiveInt(cfg.executiveTopN,5)),top5=positive.slice(0,5).reduce((n,g)=>n+g.total*sign,0),top10=positive.slice(0,10).reduce((n,g)=>n+g.total*sign,0),products=aggregate(scoped,"product",periods).filter(g=>g.total!==null&&g.total*sign>0).sort((a,b)=>b.total*sign-a.total*sign).slice(0,3);
 return{available:true,exclusions,scoped,items,identified,positive,top,products,behaviors,alerts,newItems,newAmount:newItems.reduce((n,e)=>n+(e.behavior.current??0),0),allPositive,total:total===null?null:total*sign,missing,top5Pct:allPositive>0?top5/allPositive*100:null,top10Pct:allPositive>0?top10/allPositive*100:null};
}
function executiveModel(records,state,cfg,dimension="costCenter"){
 const periods=monthRange(state.from,state.to),node={...scenarioSeries(records),records},current=executiveComparison(node,periods,cfg),ytdPeriods=monthRange(state.b?.slice(0,4)+"-01",state.b),year=executiveComparison(node,ytdPeriods,cfg),month=executiveComparison(node,[state.b],cfg),previousPeriod=monthShift(state.b,-1),mom=movementComparison(periodValue(node.months,previousPeriod),periodValue(node.months,state.b),{allowBase:comparisonCoverage(cfg,"actual",previousPeriod),allowAnalysis:comparisonCoverage(cfg,"actual",state.b)}),trend=executiveTrend(node,state.b,cfg),sign=bool(cfg.invertSign)?-1:1;
 const aggregateRole=records.some(r=>r[dimension]?.all&&(recordRole(r)==="actual"||Boolean(cfg.budgetMember))),items=aggregate(records,dimension,periods),drivers=items.map(item=>{const comparison=executiveComparison(item,periods,cfg);return{item,comparison:aggregateRole?{...comparison,available:false,delta:null,pct:null,rawDelta:null,status:"Dimensão agregada: detalhe "+(F[dimension]||dimension)+" no Realizado e na base para comparar os itens."}:comparison};}),comparable=drivers.filter(e=>e.comparison.available),adverse=comparable.filter(e=>expenseDirection(e.comparison.rawDelta,cfg)==="increase").sort((a,b)=>Math.abs(b.comparison.delta)-Math.abs(a.comparison.delta)||a.item.label.localeCompare(b.item.label,"pt-BR")),favorable=comparable.filter(e=>expenseDirection(e.comparison.rawDelta,cfg)==="reduction").sort((a,b)=>Math.abs(b.comparison.delta)-Math.abs(a.comparison.delta)||a.item.label.localeCompare(b.item.label,"pt-BR"));
 const spend=drivers.filter(e=>e.comparison.b!==null&&e.comparison.b>0).sort((a,b)=>b.comparison.b-a.comparison.b),grossAdverse=adverse.reduce((n,e)=>n+Math.abs(e.comparison.delta),0),grossFavorable=favorable.reduce((n,e)=>n+Math.abs(e.comparison.delta),0),top3Adverse=adverse.slice(0,3).reduce((n,e)=>n+Math.abs(e.comparison.delta),0),groups=aggregate(records,"group",periods).filter(g=>g.total!==null&&g.total*sign>0).sort((a,b)=>b.total*sign-a.total*sign),last3=Array.from({length:3},(_,i)=>monthShift(state.b,i-2)),recentPressure=last3.map(p=>({period:p,comparison:executiveComparison(node,[p],cfg)})),streak=recentPressure.every(e=>e.comparison.available&&expenseDirection(e.comparison.rawDelta,cfg)==="increase");
 const suppliers=executiveSupplierSummary(records,periods,state,cfg),unassignedRecords=records.filter(r=>recordRole(r)==="actual"&&periods.includes(r.period)&&!r.supplier?.all&&!executiveSupplierAssigned(r.supplier)),unassigned=sumPeriods(scenarioSeries(unassignedRecords).months,periods);
 return{periods,node,current,year,month,mom:{...mom,delta:cfg._executiveCoverageIssues?.actual||mom.delta===null?null:mom.delta*sign,pct:cfg._executiveCoverageIssues?.actual||mom.pct===null?null:mom.pct*sign},previousPeriod,trend,dimension,driverAggregate:aggregateRole,drivers,adverse,favorable,spend,grossAdverse,grossFavorable,top3AdversePct:grossAdverse>0?top3Adverse/grossAdverse*100:null,groups,recentPressure,streak,suppliers,unassigned:cfg._executiveCoverageIssues?.actual?null:unassigned===null?0:unassigned*sign};
}
function executiveCsv(model,cfg){
 const safe=v=>/^\s*[=+\-@\t\r]/.test(String(v??""))?"'"+v:String(v??""),quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"',rows=[["Seção","Item","Realizado (R$)","Base (R$)","Desvio (R$)","Variação (%)","Observação"]],fmt=v=>v===null||v===undefined?"-":money(v,false);
 for(const [label,c]of [["Período",model.current],["YTD",model.year],["Mês",model.month]])rows.push(["Status",label,fmt(c.b),fmt(c.a),fmt(c.delta),fmt(c.pct),c.available?(c.basis==="budget"?"Realizado vs Orçado":"Realizado vs mesmo intervalo AA"):c.status]);
 for(const e of (model.separation?.enabled?model.separation.managerial.drivers:model.drivers))rows.push([(model.separation?.enabled?"Focos gerenciais por ":"Desvios por ")+(F[model.dimension]||model.dimension),safe(e.item.label),fmt(e.comparison.b),fmt(e.comparison.a),fmt(e.comparison.delta),fmt(e.comparison.pct),e.comparison.status||""]);
 const inv=model.investigation;if(inv){const c=inv.comparison,note="Realizado "+c.analysisPeriod+" − "+(inv.mode==="budget"?"Orçado ":"Realizado ")+c.basePeriod;rows.push(["Investigação mensal",note,fmt(c.b),fmt(c.a),fmt(c.delta),fmt(c.pct),c.available?"":c.status]);for(const e of inv.drivers)rows.push(["Investigação mensal por "+(F[inv.dimension]||inv.dimension),safe(e.item.label),fmt(e.comparison.b),fmt(e.comparison.a),fmt(e.comparison.delta),fmt(e.comparison.pct),note+" · "+(e.comparison.status||"")]);}
 const split=model.separation;if(split?.enabled){for(const report of [split.period,split.monthly]){const section=report.kind==="period"?"Segregação do período":"Segregação mensal";for(const [label,c]of [["Gerencial",report.managerial],["Efeitos segregados",report.effects],["Sem classificação detalhada",report.unknown],["Consolidado",report.total]])rows.push([section,label,fmt(c.b),fmt(c.a),fmt(c.delta),fmt(c.pct),!report.complete?"Valores recebidos; classificação incompleta impede desvios por recorte":report.reconciled?"Gerencial + segregados + sem classificação = consolidado":"Cobertura incompleta da comparação"]);for(const g of report.rows)rows.push([section,safe(g.label),fmt(g.comparison.b),fmt(g.comparison.a),fmt(g.comparison.delta),fmt(g.comparison.pct),"Classificação recebida do SAC; fora dos focos gerenciais"]);}}
 const s=model.suppliers;if(s.available){rows.push(["Fornecedores","Total analisável",fmt(s.total),"-","-","-",safe("Exclusões: "+(s.exclusions.join('; ')||"nenhuma"))]);for(const g of s.positive)rows.push(["Fornecedores",safe(g.label),money(g.total,cfg.invertSign),"-","-","-",safe(s.behaviors.find(e=>e.item.id===g.id)?.behavior.label||"")]);rows.push(["Fornecedores","Sem fornecedor identificado",fmt(s.missing),"-","-","-","Após as exclusões configuradas"]);}
 return"\uFEFF"+rows.map(row=>row.map(quote).join(';')).join('\r\n');
}


function executiveMonthlyComparison(node,state,cfg,mode){
 const actual=executiveWindow(node,[state.b],cfg),base=executiveWindow(node,[mode==="budget"?state.b:state.a],cfg,mode==="budget"?"budget":"actual"),sign=bool(cfg.invertSign)?-1:1;
 if(mode==="budget"&&!cfg.budgetMember){base.complete=false;base.value=null;base.issue="Configure e envie a versão Orçado para comparar o mesmo mês.";}
 const available=actual.complete&&base.complete&&actual.value!==null&&base.value!==null,status=actual.issue||base.issue||(!actual.complete?"Realizado sem cobertura no mês de análise":!base.complete?(mode==="budget"?"Orçado sem cobertura no mês de análise":"Realizado sem cobertura no mês de referência"):"");
 const c=available?compare(base.value*sign,actual.value*sign):{a:base.value===null?null:base.value*sign,b:actual.value===null?null:actual.value*sign,delta:null,pct:null,status};
 return{...c,available,actual,base,mode,basePeriod:mode==="budget"?state.b:state.a,analysisPeriod:state.b,rawDelta:c.delta===null?null:c.delta*sign};
}
function executiveInvestigation(records,state,cfg,dimension,mode){
 mode=mode==="months"?"months":"budget";
 const relevant=records.filter(r=>recordRole(r)==="actual"||mode==="budget"),driverAggregate=relevant.some(r=>r[dimension]?.all),node=scenarioSeries(records),comparison=executiveMonthlyComparison(node,state,cfg,mode);
 const drivers=aggregate(records,dimension,[state.b]).map(item=>{const c=executiveMonthlyComparison(item,state,cfg,mode);return{item,comparison:driverAggregate?{...c,available:false,delta:null,pct:null,rawDelta:null,status:"Dimensão agregada: detalhe "+F[dimension]+" nas duas bases para comparar os itens."}:c};});
 const valid=drivers.filter(e=>e.comparison.available),sort=(a,b)=>Math.abs(b.comparison.delta)-Math.abs(a.comparison.delta)||a.item.label.localeCompare(b.item.label,"pt-BR");
 return{mode,dimension,comparison,driverAggregate,drivers,adverse:valid.filter(e=>expenseDirection(e.comparison.rawDelta,cfg)==="increase").sort(sort),favorable:valid.filter(e=>expenseDirection(e.comparison.rawDelta,cfg)==="reduction").sort(sort)};
}
function supplierClosingReview(records,analysisPeriod,cfg){
 const actual=records.filter(r=>recordRole(r)==="actual"),exclusions=groupExclusionList(cfg.supplierExcludedGroups),window=Array.from({length:6},(_,i)=>monthShift(analysisPeriod,i-6)),sign=bool(cfg.invertSign)?-1:1,coverage=cfg._periodCoverage?.actual||[...new Set(actual.map(r=>r.period))];
 const unavailable=reason=>({available:false,reason,analysisPeriod,window,entries:[],candidates:[],exclusions});
 if(cfg._executiveCoverageIssues?.actual)return unavailable(cfg._executiveCoverageIssues.actual);
 if(exclusions.length&&actual.some(r=>r.group?.all))return unavailable("Detalhe Grupo de conta para aplicar as exclusões de fornecedores.");
 const scoped=supplierAnalysisRecords(actual,exclusions);
 if(scoped.some(r=>r.supplier?.all))return unavailable("Detalhe Fornecedor para conferir o fechamento.");
 if(!coverage.includes(analysisPeriod))return unavailable("Não há Realizado recebido para o mês de análise. Atualize a carga antes de apontar fornecedores sem lançamento.");
 if(window.some(p=>!coverage.includes(p)))return unavailable("O histórico recebido não cobre os seis meses anteriores. Amplie a carga para avaliar recorrência sem confundir ausência com falta de dados.");
 const suppliers=aggregate(scoped,"supplier",window),entries=[];
 for(const item of suppliers){
  if(!executiveSupplierAssigned(item))continue;
  const values=window.map(p=>periodValue(item.months,p)),positive=values.filter(v=>v!==null&&v*sign>0),lastTwo=window.slice(-2).every(p=>(periodValue(item.months,p)??0)*sign>0);
  if(positive.length<3||!lastTwo)continue;
  const behavior=supplierBehavior(item,analysisPeriod,cfg),current=behavior.current,baseline=behavior.baseline,lower=behavior.lower;
  if(baseline===null)continue;
  const code=current===null?"missing":current===0?"zero":current<0?"credit":current<lower?"low":"normal",gap=current===null?baseline:current<0?null:Math.max(0,baseline-current),needsReview=code==="credit"||["missing","zero","low"].includes(code)&&gap>behavior.limit;
  const history=item.records.filter(r=>window.includes(r.period)&&r.value*sign>0),products=aggregate(history,"product",window).filter(g=>g.total*sign>0).sort((a,b)=>b.total*sign-a.total*sign).slice(0,2),lastPeriod=window.filter(p=>(periodValue(item.months,p)??0)*sign>0).at(-1);
  entries.push({item,code,current,baseline,lower,limit:behavior.limit,gap,needsReview,positiveMonths:positive.length,lastPeriod,products,label:{missing:"Sem lançamento no mês",zero:"Valor líquido zerado",low:"Abaixo da faixa habitual",credit:"Crédito ou estorno",normal:"Dentro ou acima da faixa"}[code],action:code==="credit"?"Conferir estorno e documentos do mês":"Conferir nota, provisão e continuidade do serviço"});
 }
 const order={missing:0,zero:0,low:1,credit:2,normal:3},candidates=entries.filter(e=>e.needsReview).sort((a,b)=>order[a.code]-order[b.code]||(b.gap??0)-(a.gap??0)||a.item.label.localeCompare(b.item.label,"pt-BR"));
 return{available:true,analysisPeriod,window,exclusions,entries,candidates,missingCount:candidates.filter(e=>["missing","zero"].includes(e.code)).length,lowCount:candidates.filter(e=>e.code==="low").length,creditCount:candidates.filter(e=>e.code==="credit").length,gap:candidates.reduce((n,e)=>n+(e.gap??0),0)};
}
function supplierClosingCsv(review,entries=review.candidates){
 const safe=v=>/^\s*[=+\-@\t\r]/.test(String(v??""))?"'"+v:String(v??""),quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"',fmt=v=>v===null||v===undefined?"—":money(v,false),rows=[["Mês de análise","Código fornecedor","Fornecedor","Sinal de triagem","Padrão mensal (R$)","Limite inferior (R$)","Contabilizado no mês (R$)","Diferença indicativa (R$)","Meses positivos de 6","Último mês positivo","Produtos habituais","Conferência","Escopo"]];
 if(review.available)for(const e of entries)rows.push([review.analysisPeriod,safe(e.item.id),safe(e.item.label),e.label,fmt(e.baseline),fmt(e.lower),fmt(e.current),fmt(e.gap),e.positiveMonths,e.lastPeriod,safe(e.products.map(g=>g.label).join('; ')),e.action+". Não confirma nota ou provisão faltante.",safe("Exclui: "+(review.exclusions.join('; ')||"nenhum grupo"))]);
 else rows.push([review.analysisPeriod,"","",review.reason]);
 return"\uFEFF"+rows.map(row=>row.map(quote).join(';')).join('\r\n');
}

function segregationKey(value){return norm(String(value??"").trim().replace(/^\d+\s*[-–—.)]\s*/,""));}
function segregationTerm(item,terms){
 if(!item||item.all)return null;
 const keys=[segregationKey(item.id),segregationKey(item.label)],same=(a,b)=>a===b||["RATEIO","RATEIOS"].includes(a)&&["RATEIO","RATEIOS"].includes(b);
 return terms.find(term=>keys.some(k=>same(k,segregationKey(term))))??null;
}
function classificationMissing(item){return!item||item.all||!norm(item.id)||["","SEMINFORMACAO","UNASSIGNED","NOTASSIGNED","NAOATRIBUIDO"].includes(norm(item.label));}
function executivePartition(records,cfg){
 const terms=groupExclusionList(cfg.segregatedGroups===undefined?["IFRS 16","Outros","PBA","Rateios","Contingências & Honorarios de Exito","Consórcio Ñ Operado"]:cfg.segregatedGroups),enabled=Boolean(cfg._hasExecutiveClass||cfg.executiveClass),managerial=[],segregated=[],unknown=[],categories=new Map();
 if(!enabled)return{enabled:false,available:false,terms,managerial:records,segregated,unknown,categories:[],issues:{},reason:"Mapeie a dimensão calculada executiva em Configurar widget para separar os efeitos. Os valores atuais permanecem consolidados."};
 for(const r of records){
  if(classificationMissing(r.executiveClass)){unknown.push(r);continue;}
  const term=segregationTerm(r.executiveClass,terms);
  if(term===null){managerial.push(r);continue;}
  segregated.push(r);if(!categories.has(term))categories.set(term,{label:term,records:[],ids:new Set()});const category=categories.get(term);category.records.push(r);category.ids.add(r.executiveClass.id);
 }
 const issues={};for(const role of ["actual","budget"])if(unknown.some(r=>recordRole(r)===role))issues[role]=(role==="budget"?"Orçado":"Realizado")+" sem classificação executiva detalhada em parte do contexto. O consolidado permanece disponível; complete a dimensão calculada para comparar o gerencial e os efeitos.";
 return{enabled:true,available:!unknown.length,terms,managerial,segregated,unknown,categories:[...categories.values()].map(c=>({...c,id:[...c.ids][0],ids:[...c.ids]})),issues,reason:unknown.length?"Há valores sem classificação executiva detalhada. Eles estão identificados na conciliação.":terms.length?"":"Lista de grupos segregados vazia: todos os registros classificados permanecem no gerencial."};
}
function executiveSeparation(records,state,cfg,dimension,mode){
 const partition=executivePartition(records,cfg);if(!partition.enabled)return{...partition};
 const partitionCfg={...cfg,_executiveCoverageIssues:{...cfg._executiveCoverageIssues,...partition.issues}},managerial=executiveModel(partition.managerial,state,partitionCfg,dimension),periods=monthRange(state.from,state.to),totalNode=scenarioSeries(records);
 const windows=(scope,kind)=>{const node=scenarioSeries(scope);return kind==="monthly"?executiveMonthlyComparison(node,state,cfg,mode):executiveComparison(node,periods,cfg);};
 const makeReport=kind=>{
  const total=windows(records,kind),gerencial=windows(partition.managerial,kind),effects=windows(partition.segregated,kind),unknown=windows(partition.unknown,kind),rows=partition.categories.map(c=>({...c,comparison:windows(c.records,kind)})).sort((a,b)=>Math.abs(b.comparison.delta??b.comparison.b??0)-Math.abs(a.comparison.delta??a.comparison.b??0));
  const relevantRoles=kind==="monthly"&&mode==="months"?["actual"]:["actual",...(cfg.budgetMember?["budget"]:[])],complete=!Object.keys(partition.issues).some(r=>relevantRoles.includes(r)),reconciled=total.available&&[gerencial,effects,unknown].every(c=>c.available)&&Math.abs(gerencial.delta+effects.delta+unknown.delta-total.delta)<.01;
  const received={managerial:gerencial,effects,unknown},limited=(c,keepReceived=false)=>({...c,a:!keepReceived&&partition.issues[kind==="monthly"&&mode==="months"?"actual":cfg.budgetMember?"budget":"actual"]?null:c.a,b:!keepReceived&&partition.issues.actual?null:c.b,available:false,delta:null,pct:null,rawDelta:null,status:"Classificação executiva incompleta nas bases comparadas"});
  return{kind,total,managerial:complete?gerencial:limited(gerencial),effects:complete?effects:limited(effects),unknown:complete?unknown:limited(unknown,true),rows:complete?rows:rows.map(r=>({...r,comparison:limited(r.comparison)})),received,complete,reconciled,hasUnknown:partition.unknown.some(r=>relevantRoles.includes(recordRole(r)))};
 };
 return{...partition,cfg:partitionCfg,managerial,period:makeReport("period"),monthly:makeReport("monthly"),investigation:executiveInvestigation(partition.managerial,state,partitionCfg,dimension,mode)};
}

const Core={segregationKey,segregationTerm,classificationMissing,executivePartition,executiveSeparation,executiveMonthlyComparison,executiveInvestigation,supplierClosingReview,supplierClosingCsv,executiveFilterIssues,executiveWindow,executiveComparison,executiveTrend,executiveSupplierAssigned,executiveSupplierSummary,executiveModel,executiveCsv,groupExclusionList,isExcludedSupplierGroup,isPersonnelRecord,supplierAnalysisRecords,supplierBehavior,supplierPeriodItems,median,SUPPLIER_SIGNALS,sortTableItems,movementLabel,movementComparison,comparisonCoverage,budgetKpis,chartLayout,bridgeLayout,config,numeric,member,period,rowsOf,build,filter,choices,aggregate,compare,money,switchPage,changeFilter,title,dedupeTotals,ccList,ccKey,defaults:D,fields:F,recordRole,scenarioSeries,periodValue,sumPeriods,activeMode,comparisonFor,ytd,contextMetrics,ytdNote,tableColumns,tableValues,detailRecords,csvRows,positiveInt,displayedDelta,expenseDirection,variationShare,rankVariation,variationBridge,selectionIds,GROUPABLE,thresholdValue,materialityFor,applyMateriality,monthsWithMovement,monthShift,monthRange,movingAverage,ytdComparisonSeries,stackedSeries,evolutionData,abbreviatedMoney};
if(typeof module!=="undefined"&&module.exports)module.exports=Core;if(typeof HTMLElement==="undefined"||typeof customElements==="undefined")return;
const css="\n:host{display:block;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;container-name:gaexplorer;container-type:inline-size;font:13px \"Segoe UI\",Arial,sans-serif;color:#19382c}\n:host,*{box-sizing:border-box}button,input,select{font:inherit}button{cursor:pointer;border:1px solid #d6e2da;border-radius:6px;padding:7px 11px;background:#fff;color:#28503b;max-width:100%;overflow-wrap:anywhere}button:hover{background:#edf4ef}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible,.app:focus-visible{outline:2px solid #287a54;outline-offset:2px}\n.app{height:100%;min-height:0;min-width:0;max-width:100%;overflow-y:auto;overflow-x:hidden;overscroll-behavior:auto;scrollbar-gutter:stable;padding:18px;background:#f5f8f5}\n.head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap}.head>div{flex:1 1 260px;min-width:0}.head>button{flex:0 1 auto}h1{font-size:24px;margin:0 0 5px;letter-spacing:-.5px;overflow-wrap:anywhere}h2{font-size:14px;margin:0 0 10px;overflow-wrap:anywhere}.muted,.note{font-size:11px;color:#677b6d;line-height:1.5;overflow-wrap:anywhere}.note{margin:8px 0}\n.tabs{display:flex;gap:5px;margin:16px 0 12px;flex-wrap:wrap}.tabs button{background:transparent;border:0}.tabs button[aria-pressed=true]{background:#2b513a;color:#fff;font-weight:650}\n.controls{display:flex;gap:9px;align-items:flex-end;flex-wrap:wrap;margin:10px 0}.controls>label,.controls>.combo{flex:1 1 160px;min-width:0;max-width:100%}.controls>button{flex:0 1 auto}label{display:grid;gap:5px;min-width:0;font-size:11px;color:#536b5a}input,select{width:100%;min-width:0;max-width:100%;padding:8px;border:1px solid #d6e0d8;border-radius:5px;background:#fff;color:#1f3c2c}select{cursor:pointer}\n.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.card,.panel{min-width:0;max-width:100%;padding:15px;background:#fff;border:1px solid #dfe7e0;border-radius:9px}.card span{font-size:11px;color:#6c7b71;display:block;overflow-wrap:anywhere}.card b{font-size:clamp(16px,2cqw,25px);font-variant-numeric:tabular-nums;display:block;line-height:1.25;margin:7px 0 4px;white-space:normal;overflow-wrap:anywhere}.card small{display:block;font-size:10px;color:#738378;line-height:1.5;overflow-wrap:anywhere}.good{color:#17804e}.bad{color:#ae3b30}\n.bread{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin:10px 0}.bread button{padding:5px 8px;font-size:11px;text-align:left}.context-selection{padding:4px 7px;border:1px solid #d6e2da;border-radius:5px;font-size:11px;background:#fff;max-width:100%;overflow-wrap:anywhere}\n.insights{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:14px 0}.insights>.panel{min-width:0}.analysis-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start;margin:14px 0}.ranking-panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}\n.rank{display:grid;gap:6px;max-height:380px;overflow:auto;scrollbar-gutter:stable}.rank button{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);gap:6px;padding:8px;text-align:left;font-size:11px}.rank span{min-width:0;overflow-wrap:anywhere}.rank b{text-align:right;font-size:12px;line-height:1.4;overflow-wrap:anywhere}.rank-kind{grid-column:1/-1;font-size:10px;line-height:1.4;overflow-wrap:anywhere}.bar{height:3px;background:#e7ede9;grid-column:1/-1}.bar i{display:block;height:3px;background:#5a876b}.increase{color:#ae3b30}.reduction{color:#17804e}.bar i.increase{background:#ae3b30}.bar i.reduction{background:#17804e}\n.bridge-panel{margin:0}.bridge-canvas,.evolution-canvas{width:100%;min-width:0;max-width:100%}.bridge-svg,.evolution-svg{display:block;width:100%;max-width:100%;height:auto}.bridge-bar{cursor:pointer;touch-action:manipulation}.bridge-bar:focus-visible{outline:2px solid #287a54;outline-offset:2px}.bridge-bar:focus-visible .bridge-value-bar,.bridge-bar[aria-pressed=true] .bridge-value-bar{stroke:#142d21;stroke-width:2}.bridge-detail{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:34px;margin-top:8px}.bridge-detail-text{flex:1 1 180px;min-width:0}.bridge-explore[hidden]{display:none}.bridge-warning{color:#805119}\n.bridge-compact{display:grid;gap:8px;max-height:370px;overflow:auto;scrollbar-gutter:stable;padding:3px}.bridge-compact-scale{display:flex;justify-content:space-between;gap:10px;font-size:10px;color:#677b6d;overflow-wrap:anywhere}.bridge-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(105px,45%);gap:7px 12px;width:100%;text-align:left;padding:9px}.bridge-row-name{min-width:0;overflow-wrap:anywhere;font-size:12px}.bridge-row-name small{display:block;font-size:10px;margin-top:3px}.bridge-row-value{text-align:right;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;align-self:center;font-size:13px}.bridge-track{display:block;position:relative;grid-column:1/-1;height:16px;background:#edf2ee;border-radius:3px;overflow:hidden}.bridge-track i{display:block;position:absolute;top:2px;height:12px;min-width:2px;border-radius:2px}.bridge-zero{position:absolute;top:0;bottom:0;width:1px;background:#567361}.bridge-row[aria-pressed=true]{border-color:#287a54;background:#edf4ef}\n.chart-views{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.chart-views [aria-pressed=true]{background:#2b513a;color:#fff}.chart-legend{display:flex;gap:8px 14px;flex-wrap:wrap;padding:0;list-style:none;font-size:11px;margin:10px 0}.chart-legend li{display:flex;align-items:flex-start;gap:5px;min-width:0;max-width:100%;overflow-wrap:anywhere}.legend-symbol{font-weight:800;font-size:15px;flex:none}.chart-point{cursor:pointer;touch-action:manipulation}.chart-point:focus-visible{outline:none}.chart-point:focus-visible .chart-hit,.chart-point[aria-pressed=true] .chart-hit{stroke:#142d21;stroke-width:2}.chart-detail{white-space:pre-wrap;overflow-wrap:anywhere;background:#edf4ef;border:1px solid #c7d9cc;border-radius:6px;padding:10px;margin:10px 0;font-size:12px;line-height:1.7}.chart-detail[hidden]{display:none}.base-zero{font-size:10px}\n.matrix{padding:0;max-width:100%;max-height:var(--ga-table-height,460px);overflow:auto;position:relative;overscroll-behavior:auto}table{border-collapse:separate;border-spacing:0;width:100%;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}th,td{padding:9px 12px;text-align:right;border-bottom:1px solid #e9efea;background:#fff}th{position:sticky;top:0;z-index:2;background:#edf4ef;font-size:11px;color:#3b5b47}th:first-child,td:first-child{text-align:left;position:sticky;left:0;z-index:1;white-space:normal;min-width:clamp(145px,22cqw,280px);max-width:320px}th:first-child{z-index:3}tbody tr:nth-child(even) td{background:#fafcfb}.total td{font-weight:700;background:#eaf2ec!important}.child td:first-child{padding-left:28px}.rowname{display:flex;align-items:center;gap:6px}.rowname .name{border:0;background:transparent;padding:0;text-align:left;flex:1;min-width:0;font-weight:inherit;overflow-wrap:anywhere}.small{padding:2px 5px;font-size:11px;flex:none}.a{background:#f7f8f4!important}.b{background:#f0f5ef!important}\n.notice{padding:11px 14px;background:#fff7df;border:1px solid #eee0b8;border-radius:6px;margin:10px 0;font-size:12px;line-height:1.5;overflow-wrap:anywhere}.notice button{margin:5px 8px 0 0}.error{padding:22px;background:#fff;border:1px solid #dee7df;border-radius:8px;line-height:1.6;overflow-wrap:anywhere}.wraphead{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0 8px}.list{max-width:100%;overflow:auto;max-height:var(--ga-table-height,460px)}.list td{white-space:normal;min-width:130px;max-width:340px;overflow-wrap:anywhere}.list th:first-child,.list td:first-child{min-width:100px}.pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap;margin-top:10px}\n.combo{position:relative;min-width:0;max-width:100%}.combo-label{display:block;font-size:11px;color:#536b5a;margin-bottom:5px}.combo-trigger{width:100%;display:flex;justify-content:space-between;gap:8px;text-align:left;padding:8px;white-space:normal}.combo-trigger>span{flex:none}.combo-panel{position:absolute;z-index:30;top:100%;left:0;width:max(100%,280px);max-width:min(420px,calc(100cqw - 36px));max-height:420px;overflow-y:auto;padding:12px;background:#fff;border:1px solid #bfcfc3;border-radius:8px;box-shadow:0 8px 25px #19382c26}.combo:last-child .combo-panel{left:auto;right:0}.combo-actions{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.combo-actions button{font-size:10px;padding:6px}.combo-options{max-height:250px;overflow:auto}.combo-options label{display:flex;align-items:center;gap:8px;margin:0;padding:7px;min-width:0;font-size:12px;cursor:pointer}.combo-options label>span{min-width:0;overflow-wrap:anywhere}.combo-options input{width:16px;min-width:16px;height:16px;flex:none;padding:0}.combo-options [aria-selected=true]{background:#edf5ef}.combo-options input:focus-visible{outline-offset:3px}.materiality-controls label{max-width:260px}\n@container gaexplorer (min-width:1250px){.analysis-grid{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}}\n@container gaexplorer (max-width:850px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.card b{font-size:20px}}\n@container gaexplorer (max-width:620px){.app{padding:10px}.ranking-panels{grid-template-columns:minmax(0,1fr)}h1{font-size:20px}.card,.panel{padding:12px}.matrix{padding:0}.chart-views button{flex:1 1 145px}.controls>label,.controls>.combo{flex-basis:145px}.materiality-controls label{max-width:none}.combo-panel{max-width:calc(100cqw - 24px)}}\n@container gaexplorer (max-width:380px){.cards{grid-template-columns:minmax(0,1fr)}.controls>label,.controls>.combo,.controls>button{flex:1 1 100%}.head>button{width:100%}.bridge-row{grid-template-columns:minmax(0,1fr)}.bridge-row-value{text-align:left}.tabs button{flex:1 1 42%}}\n\n\n.kpi-strip{margin:12px 0 8px;min-width:0}.kpi-heading{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;color:#536b5a;font-size:11px}.kpi-heading small{font-size:10px;color:#738378}\n.kpi-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.kpi-card{min-width:0;display:grid;grid-template-columns:minmax(0,1fr) 92px;min-height:82px;background:#fff;border:1px solid #d5dfd7;border-left:4px solid #397349;border-radius:4px;overflow:hidden}.kpi-card[data-kpi=budget]{border-left-color:#646d67}\n.kpi-main{padding:10px 12px;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px}.kpi-label{font-size:12px;color:#617066;line-height:1.25}.kpi-value{font-size:clamp(16px,1.5cqw,21px);line-height:1.2;letter-spacing:-.2px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;min-width:0}.kpi-note{font-size:10px;color:#738378;line-height:1.25;overflow-wrap:anywhere}\n.kpi-side{min-width:0;padding:9px 8px;display:flex;flex-direction:column;justify-content:center;gap:5px;background:#f1f3f1;border-left:1px solid #e5eae5}.kpi-side-label{font-size:10px;line-height:1.2;color:#58655c}.kpi-change{font-size:11px;line-height:1.3;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.kpi-change>span{font-size:9px}.kpi-side small{font-size:9px;color:#778379;line-height:1.2}.kpi-status-text{font-size:11px;line-height:1.3;overflow-wrap:anywhere}\n.ytd-summary{min-width:0;border:1px solid #dfe7e0;border-radius:5px;background:#fff;margin:8px 0 12px;padding:0 12px}.ytd-summary>summary{cursor:pointer;padding:9px 0;font-size:11px;color:#536b5a;line-height:1.4}.ytd-summary .cards{margin:4px 0 10px;gap:8px}.ytd-summary .card{padding:10px;border-radius:4px}.ytd-summary .card b{font-size:17px;margin:5px 0 3px}.ytd-summary>summary:focus-visible{outline:2px solid #287a54;outline-offset:2px}\n@container gaexplorer (max-width:1100px){.kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.kpi-value{font-size:20px}}\n@container gaexplorer (max-width:560px){.kpi-grid{grid-template-columns:minmax(0,1fr);gap:7px}.kpi-card{min-height:76px;grid-template-columns:minmax(0,1fr) 100px}.kpi-main{padding:9px 10px}.kpi-value{font-size:19px}}\n@container gaexplorer (max-width:300px){.kpi-card{grid-template-columns:minmax(0,1fr) 78px}.kpi-side{padding:8px 6px}.kpi-value{font-size:16px}.kpi-change{font-size:10px}}\n\n.row-label{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}.rowname .row-label .name{flex:initial;width:100%}.comparison-badge{display:block;align-self:flex-start;max-width:100%;border:1px solid #c8dbcf;border-radius:3px;padding:2px 5px;background:#edf5ef;font-size:9px;line-height:1.35;white-space:normal;color:#42624c;overflow-wrap:anywhere}\n\n.matrix th:not(:first-child){padding:0}.column-sort{display:flex;align-items:center;justify-content:flex-end;gap:8px;width:100%;min-height:36px;border:0;border-radius:0;padding:9px 12px;background:transparent;color:inherit;text-align:right;font-size:11px;white-space:nowrap;font-weight:600}.column-sort:hover{background:#dfece2}.column-sort:focus-visible{outline-offset:-3px}.sort-indicator{font-size:10px;color:#7e9385;flex:none}th[aria-sort=ascending],th[aria-sort=descending]{background:#dcecdf}th[aria-sort=ascending] .sort-indicator,th[aria-sort=descending] .sort-indicator{color:#235b39}.matrix,.rank,.bridge-compact,.combo-options,.combo-panel,.list{overscroll-behavior:auto}\n.supplier-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.supplier-summary .card{padding:12px 14px;text-align:left;border-radius:6px}.supplier-summary .card b{font-size:clamp(17px,1.7cqw,24px)}.supplier-summary button.card{border-left:3px solid #bc8438}.supplier-summary button.card[aria-pressed=true]{outline:2px solid #bc8438}.supplier-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:14px;margin:14px 0;align-items:stretch}.supplier-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}.supplier-top{display:grid;gap:4px}.supplier-rank-row{display:grid;grid-template-columns:20px minmax(0,1fr) minmax(35px,25%) 96px;gap:8px;align-items:center;width:100%;border:0;background:#fff;padding:7px 5px;text-align:left;font-size:12px}.supplier-rank-row[aria-pressed=true]{background:#e8f3eb;box-shadow:inset 3px 0 #2b613e}.supplier-rank-row .supplier-number{font-size:11px;color:#7a9081}.supplier-rank-row .supplier-name{min-width:0;overflow-wrap:anywhere}.supplier-rank-row strong{text-align:right;font-variant-numeric:tabular-nums;font-size:12px}.supplier-rank-row strong small{font-size:10px;color:#6a7e70;font-weight:400;display:block}.supplier-track{display:block;background:#edf2ee;height:7px;border-radius:2px;overflow:hidden}.supplier-track i{display:block;height:100%;background:#51806b}.supplier-product{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;margin:9px 0;font-size:12px}.supplier-product b{text-align:right;font-variant-numeric:tabular-nums}.supplier-product .supplier-track{grid-column:1/-1;height:5px}.supplier-product .supplier-track i{background:#6a8c9a}.supplier-note{padding:10px 12px;background:#f0f5f1;border-radius:5px;margin-top:12px;font-size:11px;line-height:1.6;overflow-wrap:anywhere}.supplier-signal{display:inline-block;padding:3px 6px;border-radius:4px;font-size:10px;font-weight:600;white-space:normal;line-height:1.4;text-align:left;max-width:180px}.supplier-signal.normal{background:#e7f3ea;color:#2c6546}.supplier-signal.high{background:#fbeae5;color:#a54338}.supplier-signal.low{background:#eaf2f7;color:#35677c}.supplier-signal.new{background:#fff0d1;color:#865d0f}.supplier-signal.reactivated{background:#eeeafa;color:#6c5a91}.supplier-signal.limited,.supplier-signal.missing,.supplier-signal.credit,.supplier-signal.zero{background:#edf0f2;color:#5b6d76}.supplier-trend{font-size:11px;white-space:normal;display:block;min-width:90px}.supplier-trend.up{color:#a54338}.supplier-trend.down{color:#35677c}.supplier-detail{margin:14px 0}.supplier-detail-grid{display:grid;grid-template-columns:1fr 1.2fr;gap:20px;align-items:center}.supplier-detail-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.supplier-detail-metrics span{font-size:11px;color:#677b6d}.supplier-detail-metrics b{font-size:17px;display:block;font-variant-numeric:tabular-nums;margin-top:6px;overflow-wrap:anywhere}.supplier-spark{width:100%;height:90px;display:block}.supplier-spark polyline{fill:none;stroke:#59806c;stroke-width:2.2}.supplier-axis{display:flex;justify-content:space-between;gap:5px;font-size:10px;color:#677b6d;flex-wrap:wrap}.supplier-rankings{margin:14px 0}.supplier-method{border:1px solid #dfe7e0;background:#fff;border-radius:6px;padding:12px;margin:14px 0}.supplier-method summary{cursor:pointer;font-size:12px;font-weight:600}.supplier-method p{font-size:11px;line-height:1.7;color:#536b5a}.supplier-method .controls label{max-width:260px}.supplier-context{display:flex;gap:7px;flex-wrap:wrap;align-items:center}.supplier-matrix-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.supplier-matrix-tools label{min-width:160px}.supplier-matrix-tools input[type=checkbox]{width:auto}.supplier-filters{border-bottom:1px solid #dfe7e0;padding-bottom:8px}.supplier-period-note{margin-bottom:10px}.supplier-panel-title{font-size:17px;margin:0 0 5px}.supplier-trend-cell{white-space:normal!important;min-width:100px}.supplier-grid .panel h2{font-size:15px}.supplier-matrix .column-sort{font-size:11px}.supplier-method .controls{margin-bottom:0}\n@container gaexplorer (max-width:900px){.supplier-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.supplier-grid{grid-template-columns:minmax(0,1fr)}.supplier-detail-grid{grid-template-columns:minmax(0,1fr)}}\n@container gaexplorer (max-width:450px){.supplier-rank-row{grid-template-columns:17px minmax(0,1fr) 30px 80px;gap:5px}.supplier-rank-row strong{font-size:11px}.supplier-detail-metrics{grid-template-columns:minmax(0,1fr)}.supplier-summary .card{padding:10px}.supplier-summary .card b{font-size:17px}}\n.exec-title{font-size:23px;margin:0}.exec-subtitle{font-size:12px;color:#65796b;margin:6px 0 14px}.exec-intro{border:1px solid #d8e4da;border-left:4px solid #397349;border-radius:7px;background:#fff;padding:13px 16px;margin:12px 0;font-size:13px;line-height:1.7}.exec-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border:1px solid #dfe7e0;background:#f9fbfd;border-radius:8px;margin:14px 0;overflow:hidden}.exec-strip>section{padding:15px;border-right:1px solid #e0e7e2;min-width:0}.exec-strip>section:last-child{border-right:0}.exec-strip h2{font-size:12px;letter-spacing:.03em;margin:0 0 5px}.exec-strip .exec-caption{font-size:11px;color:#65796b;margin-bottom:12px}.exec-line{display:flex;gap:9px;align-items:flex-start;margin:11px 0;font-size:12px;line-height:1.5}.exec-line strong{display:block;font-size:13px;font-weight:650}.exec-line small{display:block;color:#65796b;font-size:11px;line-height:1.5}.exec-icon{display:flex;align-items:center;justify-content:center;flex:none;width:23px;height:23px;border:1px solid #dce6df;border-radius:50%;background:#fff;font-size:11px;color:#4e6d59}.exec-icon.bad{color:#a13d31;background:#fff0ea;border-color:#f0d8ce}.exec-icon.good{color:#216f48;background:#eaf6ee;border-color:#cde5d5}.exec-focus{display:grid;grid-template-columns:23px minmax(0,1fr);gap:9px;margin:11px 0}.exec-focus button{border:0;padding:0;background:transparent;text-align:left;font-size:12px;line-height:1.5}.exec-focus button:hover{text-decoration:underline}.exec-focus small{display:block;font-size:11px;color:#65796b}.exec-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.exec-kpi{padding:13px 15px;border:1px solid #dce6de;background:#fff;border-radius:6px;min-width:0}.exec-kpi span{font-size:11px;color:#617568}.exec-kpi b{display:block;font-size:clamp(18px,1.9cqw,24px);font-variant-numeric:tabular-nums;line-height:1.35;margin:6px 0;overflow-wrap:anywhere}.exec-kpi small{display:block;font-size:11px;color:#65796b;line-height:1.5}.exec-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:14px 0}.exec-grid .panel{min-width:0}.exec-grid h2,.exec-suppliers h2{font-size:16px;margin-bottom:5px}.exec-list{display:grid;gap:2px;margin-top:10px;max-height:330px;overflow:auto;overscroll-behavior:auto}.exec-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 14px;width:100%;border:0;border-bottom:1px solid #e7eee8;border-radius:0;padding:10px 0;text-align:left;background:transparent;font-size:12px}.exec-row strong{text-align:right;font-variant-numeric:tabular-nums}.exec-row small{font-size:11px;color:#65796b;grid-column:1/-1;line-height:1.5}.exec-row .supplier-signal{grid-column:1/-1;justify-self:start}.exec-row .supplier-track{grid-column:1/-1;height:4px}.exec-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin:15px 0 8px}.exec-heading h2{font-size:17px;margin:0}.exec-heading label{min-width:180px}.exec-mini-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.exec-mini-metrics>div{padding:10px;background:#f2f6f3;border-radius:5px;min-width:0}.exec-mini-metrics span{font-size:11px;color:#65796b}.exec-mini-metrics b{display:block;font-size:18px;margin:6px 0;line-height:1.4;overflow-wrap:anywhere}.exec-note{padding:10px 12px;background:#f2f6f3;border-radius:5px;font-size:12px;line-height:1.7;margin-top:12px}.exec-suppliers{padding:16px;border:1px solid #dce6de;border-radius:8px;background:#fff;margin:16px 0}.exec-suppliers>.exec-grid .panel{border-radius:6px}.exec-suppliers .exec-kpis{margin:12px 0}.exec-health{display:grid;gap:7px;padding:0;list-style:none;font-size:12px;line-height:1.6;margin:10px 0}.exec-health li{padding:8px 10px;background:#f2f6f3;border-radius:5px}.exec-health li.warn{background:#fff5e2;color:#795625}.exec-empty{padding:15px 0;font-size:12px;color:#65796b;line-height:1.6}.exec-scope{font-size:11px;line-height:1.6;color:#65796b}.exec-total-split{display:grid;gap:7px;margin-top:12px}.exec-total-split>div{display:flex;justify-content:space-between;gap:12px;font-size:12px;padding:7px 0;border-bottom:1px solid #e2eae4}.exec-total-split b{font-variant-numeric:tabular-nums}.exec-audit{margin:14px 0;padding:12px;background:#fff;border:1px solid #dce6de;border-radius:6px}.exec-audit summary{font-size:12px;cursor:pointer;font-weight:600}.exec-audit p{font-size:11px;line-height:1.7;color:#65796b}.exec-toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.exec-toolbar label{min-width:200px}\n@container gaexplorer (max-width:1000px){.exec-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.exec-strip{grid-template-columns:minmax(0,1fr)}.exec-strip>section{border-right:0;border-bottom:1px solid #e0e7e2}.exec-strip>section:last-child{border-bottom:0}}\n@container gaexplorer (max-width:700px){.exec-grid{grid-template-columns:minmax(0,1fr)}.exec-suppliers{padding:12px}.exec-kpi b{font-size:19px}.exec-mini-metrics{grid-template-columns:minmax(0,1fr)}}\n@container gaexplorer (max-width:380px){.exec-kpis{grid-template-columns:minmax(0,1fr)}.exec-title{font-size:20px}.exec-row{grid-template-columns:minmax(0,1fr)}.exec-row strong{text-align:left}.exec-strip>section{padding:12px}}\n.exec-comparison-switch{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}.exec-comparison-switch button[aria-pressed=\"true\"]{background:#2e543b;color:#fff;border-color:#2e543b}.exec-investigation-context{border-left:3px solid #54795d;padding:10px 12px;background:#fff;border-radius:5px;margin:8px 0 12px;font-size:12px;line-height:1.6}.exec-investigation-context strong{display:block}.exec-focus small{line-height:1.6}.exec-closing-summary{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px;border:1px solid #dfd6bd;background:#fffdf6;border-radius:6px;font-size:12px;line-height:1.6;margin:10px 0}.supplier-closing{margin:14px 0;border-left:3px solid #a88b46}.supplier-closing h2{font-size:17px}.supplier-closing .supplier-heading{gap:12px;flex-wrap:wrap}.closing-table-wrap{width:100%;max-height:380px;overflow:auto;overscroll-behavior:auto;border:1px solid #dce6df;border-radius:5px}.closing-table{min-width:1000px;width:100%;border-collapse:collapse;font-size:12px}.closing-table th{background:#f3f6f3;position:sticky;top:0;z-index:1;text-align:left;white-space:normal;padding:11px}.closing-table td{padding:11px;border-bottom:1px solid #e1e9e2;vertical-align:top;white-space:normal;min-width:110px;max-width:260px}.closing-table td:first-child{min-width:175px}.closing-table small{display:block;font-size:11px;color:#64776a;margin-top:4px;line-height:1.6}.closing-pick{text-align:left;border:0;padding:0;background:none;font-weight:600;text-decoration:underline}.closing-badge{display:inline-block;border-radius:4px;padding:4px 6px;background:#fff0dc;color:#7c541f;line-height:1.5}.closing-badge.credit{background:#edf0f8;color:#4d5d8c}.closing-method{font-size:12px;line-height:1.65;margin-top:12px}.closing-method summary{cursor:pointer;font-weight:600}.supplier-closing .exec-kpis{margin-bottom:8px}@container (max-width:700px){.exec-closing-summary{flex-direction:column;align-items:flex-start}.exec-comparison-switch{display:grid;grid-template-columns:1fr}.exec-comparison-switch button{text-align:left}.supplier-closing{padding:12px}}\n.segregation-panel{margin:14px 0;border-left:3px solid #70869c}.segregation-panel h2{font-size:16px;margin:0}.segregation-tag{font-size:11px;background:#eef2f6;color:#496178;padding:5px 8px;border-radius:4px}.segregation-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}.segregation-table-wrap{max-width:100%;overflow:auto;max-height:340px}.segregation-table{width:100%;min-width:510px;border-collapse:collapse;font-size:12px}.segregation-table th,.segregation-table td{padding:10px;border-bottom:1px solid #e1e7e2;text-align:right}.segregation-table th{background:#f3f6f7;position:sticky;top:0}.segregation-table th:first-child,.segregation-table td:first-child{text-align:left;white-space:normal}.segregation-table small{display:block;color:#65796b;font-size:10px;margin-top:4px}.segregation-link{border:0;padding:0;background:none;text-align:left;text-decoration:underline;color:#315b70}.segregation-unknown{background:#fff8e9}.segregation-reconciliation{font-size:12px;line-height:1.6;background:#f3f6f5;padding:10px;border-radius:4px}.segregation-setup{font-size:12px;line-height:1.6}@container (max-width:700px){.segregation-kpis{grid-template-columns:1fr}.segregation-panel .exec-heading{align-items:flex-start;gap:8px;flex-direction:column}}\n";
class Explorer extends HTMLElement{
 constructor(){super();this._root=this.attachShadow({mode:"open"});this._props={};this._binding=null;this._requests=new Map();this._generation=0;this._s={page:"group",dimension:"group",focus:"group",next:"account",filters:{},path:[],expanded:new Set(),query:"",from:"",to:"",a:"",b:"",sort:"delta",chartView:"monthly",tableSort:null,executiveDimension:null,executiveCompareMode:null,supplierClosingFilter:"",supplierSignal:"",supplierTolerancePercent:null,supplierMinValue:null,ytdOpen:false,materialityMinValue:null,materialityMinPercent:null,materialityMode:null,details:false,detailFilters:[],offset:0,limit:100};this._root.addEventListener("change",e=>this._change(e));this._root.addEventListener("wheel",e=>this._wheel(e),{passive:false});this._root.addEventListener("click",e=>this._click(e));this._root.addEventListener("pointerdown",e=>{if(e.target.closest?.("[data-bridge]"))this._bridgePointer=e.pointerType;});this._combo=null;this._outsideCombo=e=>{if(this._combo&&!(e.composedPath?.()||[]).some(n=>n?.dataset?.combo===this._combo.field))this._closeCombo(false);};this._root.addEventListener("input",e=>this._input(e));this._root.addEventListener("keydown",e=>this._keyDown(e));this._root.addEventListener("toggle",e=>{if(e.target.classList?.contains("ytd-summary"))this._s.ytdOpen=e.target.open;},true);}
 connectedCallback(){
  if(typeof document!=="undefined"){document.addEventListener("pointerdown",this._outsideCombo);document.addEventListener("focusin",this._outsideCombo);}
  if(typeof ResizeObserver!=="undefined"){this._resizeObserver?.disconnect();this._resizeObserver=new ResizeObserver(()=>this._scheduleLayout());this._resizeObserver.observe(this);}
  else if(typeof window!=="undefined"){this._windowResize=()=>this._scheduleLayout();window.addEventListener("resize",this._windowResize);}
  this._render();
 }
 disconnectedCallback(){
  if(typeof document!=="undefined"){document.removeEventListener("pointerdown",this._outsideCombo);document.removeEventListener("focusin",this._outsideCombo);}
  this._resizeObserver?.disconnect();this._resizeObserver=null;
  if(this._windowResize&&typeof window!=="undefined")window.removeEventListener("resize",this._windowResize);
  this._windowResize=null;if(this._layoutFrame&&typeof cancelAnimationFrame==="function")cancelAnimationFrame(this._layoutFrame);
  this._layoutFrame=0;this._layoutPending=false;this._combo=null;
 }
 onCustomWidgetBeforeUpdate(p){this._update(p);}
 onCustomWidgetAfterUpdate(p){this._update(p);this._render();}
 onCustomWidgetResize(){this._scheduleLayout(true);}
 _scheduleLayout(force=false){
  this._layoutForced=this._layoutForced||force;if(this._layoutPending||!this.isConnected)return;this._layoutPending=true;
  const flush=()=>{
   this._layoutPending=false;this._layoutFrame=0;if(!this.isConnected)return;
   const box=this.getBoundingClientRect(),width=Math.round(this.clientWidth||box.width),height=Math.round(this.clientHeight||box.height),forced=this._layoutForced;this._layoutForced=false;
   if(!width){this._layoutWidth=0;this._layoutHeight=0;return;}if(!forced&&width===this._layoutWidth&&height===this._layoutHeight)return;
   this._layoutWidth=width;this._layoutHeight=height;
   this.style.setProperty("--ga-table-height",Math.max(180,Math.min(520,Math.round(height*0.52)))+"px");
   this._resizeCharts();
  };
  if(typeof requestAnimationFrame==="function")this._layoutFrame=requestAnimationFrame(flush);else Promise.resolve().then(flush);
 }
 _plotWidth(selector){
  const element=this._root.querySelector(selector),measured=element?.getBoundingClientRect?.().width||element?.clientWidth;
  return Math.max(180,Math.round(measured||((this.clientWidth||this._layoutWidth||700)-70)));
 }
 _resizeCharts(){
  const active=this._root.activeElement,point=active?.closest?.("[data-chart-point]")?.dataset.chartPoint,bridge=active?.closest?.("[data-bridge]")?.dataset.bridge;
  const evolution=this._root.querySelector(".evolution-canvas"),waterfall=this._root.querySelector(".bridge-canvas");
  if(evolution&&this._chartSnapshot)evolution.innerHTML=this._evolutionSvg(this._chartSnapshot);
  if(waterfall&&this._bridgeSnapshot)waterfall.innerHTML=this._bridgeMarkup(this._bridgeSnapshot);
  if(point!==undefined)this._root.querySelector('[data-chart-point="'+point+'"]')?.focus?.({preventScroll:true});
  else if(bridge!==undefined)this._root.querySelector('[data-bridge="'+bridge+'"]')?.focus?.({preventScroll:true});
  const panel=this._root.querySelector(".combo-panel"),app=this._root.querySelector(".app");
  if(panel&&app){panel.style.transform="";const rect=panel.getBoundingClientRect(),bounds=app.getBoundingClientRect(),shift=rect.right>bounds.right-8?bounds.right-8-rect.right:rect.left<bounds.left+8?bounds.left+8-rect.left:0;if(shift)panel.style.transform="translateX("+shift+"px)";}
 }
 _update(p={}){if("explorerConfig"in p&&p.explorerConfig!==this._props.explorerConfig){this._generation++;this._requests.clear();this._combo=null;this._s.materialityMinValue=null;this._s.materialityMinPercent=null;this._s.materialityMode=null;this._s.supplierTolerancePercent=null;this._s.supplierMinValue=null;this._s.supplierSignal="";this._s.executiveDimension=null;this._s.executiveCompareMode=null;this._s.supplierClosingFilter="";this._s.path=[];this._s.expanded.clear();this._s.details=false;}Object.assign(this._props,p);if("financialData"in p)this._binding=p.financialData;}
 set financialData(v){this._binding=v;if(this.isConnected)this._render();}
 get financialData(){return this._binding;}
 set explorerConfig(v){this._update({explorerConfig:v});if(this.isConnected)this._render();}
 get explorerConfig(){return this._props.explorerConfig||"{}";}
 set widgetTitle(v){this._props.widgetTitle=v;if(this.isConnected)this._render();}
 get widgetTitle(){return this._props.widgetTitle||"G&A | Análise exploratória";}
 _handle(){try{return this.dataBindings?.getDataBinding?.("financialData")||this.dataBindings?.financialData||(typeof this._binding?.getDataSource==="function"?this._binding:null);}catch(_){return null;}}
 _getBinding(){return this._binding||this._handle();}
 _scopeRecords(records=this._model?.records||[]){return this._s.page==="supplier"?supplierAnalysisRecords(records,this._model?.cfg.supplierExcludedGroups):records;}
 _supplierScopeMissing(){const m=this._model;if(!groupExclusionList(m?.cfg.supplierExcludedGroups).length)return false;if(!m?.aliases.group)return true;return filter(m.records,[...this._filters(),...this._s.path],this._s.query).some(r=>r.group?.all);}
 _filters(){return Object.entries(this._s.filters).map(([field,ids])=>({field,ids:selectionIds(ids)})).filter(f=>f.ids.length);}
 _analysisCfg(){const cfg=this._model.cfg,s=this._s;return{...cfg,materialityMinValue:s.materialityMinValue??cfg.materialityMinValue,materialityMinPercent:s.materialityMinPercent??cfg.materialityMinPercent,materialityMode:s.materialityMode??cfg.materialityMode,supplierTolerancePercent:s.supplierTolerancePercent??cfg.supplierTolerancePercent,supplierMinValue:s.supplierMinValue??cfg.supplierMinValue,...(s.page==="supplier"&&s.dimension==="supplier"?{compareMode:"months"}:{})};}
 _contextLabel(f){const ids=selectionIds(f.ids??f.id);if(ids.length>1)return F[f.field]+": "+ids.length+" selecionados";return F[f.field]+": "+(f.label||choices(this._model.records,f.field).find(x=>x.id===ids[0])?.label||ids[0]||"Todos");}
 _materialityNote(result){return result.hiddenCount?result.hiddenCount+" itens ocultos por materialidade, valor total R$ "+this._fmt(result.hiddenDelta):"";}
 _materialityControls(){const cfg=this._analysisCfg();return'<div class="controls materiality-controls"><label>Materialidade mínima (R$)<input type="number" min="0" step="any" data-control="materialityMinValue" aria-label="Materialidade mínima em reais" placeholder="Desligada" value="'+esc(cfg.materialityMinValue)+'"></label><label>Materialidade mínima (%)<input type="number" min="0" step="any" data-control="materialityMinPercent" aria-label="Materialidade mínima percentual" placeholder="Desligada" value="'+esc(cfg.materialityMinPercent)+'"></label>'+this._select("Combinar limites","materialityMode",[{id:"and",label:"E"},{id:"or",label:"OU"}],cfg.materialityMode)+'</div>';}

 _detail(k,rows=this._model?.records||[]){return rows.some(r=>r[k]&&!r[k].all&&r.value!==0);}
 _needs(k){const m=this._model;if(!m?.aliases[k])return false;const r=filter(this._scopeRecords(m.records),[...this._filters(),...this._s.path].filter(f=>f.field!==k),this._s.query);return(this._s.page==="supplier"&&this._s.dimension==="supplier"?["actual"]:["actual",...(m.cfg.budgetMember?["budget"]:[])]).some(role=>{const rows=r.filter(row=>recordRole(row)===role);return rows.some(row=>row[k].all)&&!this._detail(k,rows);});}

 _kpiPercent(value){return Number.isFinite(value)?value.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:2})+"%":"—";}
 _kpis(node){
  const cfg=this._model.cfg,k=budgetKpis(node,this._s.b,cfg);
  const tone=delta=>!Number.isFinite(delta)||delta===0||cfg.deltaPolarity==="neutral"?"":(cfg.deltaPolarity==="higher_better"?delta>0:delta<0)?"good":"bad";
  const side=(comparison,label)=>{
   const direction=!Number.isFinite(comparison.delta)||comparison.delta===0?"":comparison.delta>0?"▲":"▼",word=direction==="▲"?"Alta":direction==="▼"?"Queda":"Estável";
   const value=Number.isFinite(comparison.pct)?(comparison.pct>0?"+":"")+this._kpiPercent(comparison.pct):comparison.newMovement?"Movimento novo":comparison.status==="Base zero"?"Base zero":comparison.status==="Sem movimento"?"Sem movimento":"Sem base";
   return'<aside class="kpi-side" aria-label="'+esc(label+" · "+(Number.isFinite(comparison.pct)?word+" "+value:value)+" em relação a "+this._pl(k.previousPeriod))+'"><span class="kpi-side-label">Último mês</span><strong class="kpi-change '+tone(comparison.delta)+'"><span aria-hidden="true">'+direction+'</span> '+esc(value)+'</strong><small>'+esc(this._pl(k.previousPeriod))+'</small></aside>';
  };
  const card=(label,value,note,aside,cl="",key="")=>'<article class="kpi-card" data-kpi="'+key+'"><div class="kpi-main"><span class="kpi-label">'+esc(label)+'</span><strong class="kpi-value '+cl+'">'+esc(value)+'</strong>'+(note?'<small class="kpi-note">'+esc(note)+'</small>':"")+'</div>'+aside+'</article>';
  const actualNote=k.actualMoM.newMovement?"Movimento sem base":k.actual===null?"Sem registro no mês":"",budgetNote=!k.budgetConfigured?"Configure a versão Orçado":k.comparison.inferredBase?"Sem orçamento para o item":k.budget===null?"Sem registro no mês":"";
  const deltaNote=k.delta===null?(!k.budgetConfigured?"Orçado não configurado":"Sem comparação"):k.comparison.inferredBase?"Impacto integral · não orçado":"Realizado − Orçado";
  const pctNote=k.pct===null?(k.comparison.inferredBase?"Sem base para percentual":k.budget===0?"Base orçada zero":deltaNote):"Sobre |Orçado|";
  const status='<aside class="kpi-side kpi-status"><span class="kpi-side-label">Orçamento</span><strong class="kpi-status-text '+this._good(k.delta)+'">'+esc(k.status)+'</strong></aside>';
  const cards=card("Realizado",this._fmt(k.actual),actualNote,side(k.actualMoM,"Realizado"),"","actual")+
   card("Orçado",this._fmt(k.budget),budgetNote,side(k.budgetMoM,"Orçado"),"","budget")+
   card("Desvio",this._fmt(k.delta),deltaNote,side(k.deviationMoM,"Desvio"),this._good(k.delta),"deviation")+
   card("Variação",this._kpiPercent(k.pct),pctNote,status,this._good(k.delta),"variation");
  return'<section class="kpi-strip" aria-label="Realizado e Orçado do mês de análise"><div class="kpi-heading"><span>Realizado × Orçado · '+esc(this._pl(k.period))+'</span><small>R$ · valores completos</small></div><div class="kpi-grid">'+cards+'</div></section>';
 }

 _wheel(e){
  if(e.ctrlKey||e.metaKey||!e.cancelable)return;
  const app=this._root.querySelector(".app");if(!app)return;
  const target=e.target?.nodeType===1?e.target:e.target?.parentElement;
  const editor=target?.closest?.("input,select,textarea,[contenteditable=true]");
  if(editor&&this._root.activeElement===editor)return;
  const mode=e.deltaMode||0,unit=mode===1?16:mode===2?Math.max(1,app.clientHeight):1;
  let dx=(Number(e.deltaX)||0)*unit,dy=(Number(e.deltaY)||0)*unit;
  if(e.shiftKey&&Math.abs(dx)<0.1){dx=dy;dy=0;}
  const elements=[],seen=new Set();
  for(const node of e.composedPath?.()||[]){if(node===this._root)break;if(node?.nodeType===1&&!seen.has(node)){elements.push(node);seen.add(node);}}
  if(!seen.has(app))elements.push(app);
  const view=this.ownerDocument?.defaultView;
  const scroll=(axis,delta)=>{
   if(!delta)return false;
   const position=axis==="y"?"scrollTop":"scrollLeft",size=axis==="y"?"clientHeight":"clientWidth",extent=axis==="y"?"scrollHeight":"scrollWidth";
   for(const element of elements){
    const style=view?.getComputedStyle?.(element),overflow=axis==="y"?style?.overflowY:style?.overflowX;
    if(!/^(auto|scroll|overlay)$/.test(overflow||""))continue;
    const maximum=Math.max(0,element[extent]-element[size]),before=element[position]||0;
    if(maximum<1||(delta>0?before>=maximum-0.5:before<=0.5))continue;
    element[position]=Math.max(0,Math.min(maximum,before+delta));
    if(Math.abs(element[position]-before)>0.1)return true;
   }
   return false;
  };
  const movedY=scroll("y",dy),movedX=scroll("x",dx);
  if(movedY||movedX){e.preventDefault();e.stopPropagation();}
 }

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
   await ds.setHierarchy(dimension,"@FlatHierarchy");if(token!==this._generation)return;state.status="requested";state.message="Detalhe solicitado. Se o SAC continuar retornando apenas o total, ajuste a hierarquia de "+F[k]+" no construtor.";
  }catch(e){if(token!==this._generation)return;state.status="error";state.message=e.message||String(e);}
  if(token===this._generation)this._render();
 }
 _notice(k,inline=false){const r=this._requests.get(k);return'<div class="'+(inline?"note":"notice")+'">'+esc(r?.message||("O SAC retornou apenas o total de "+F[k]+". É necessário carregar os itens detalhados."))+(r?.status==="loading"?"":'<br><button data-load="'+k+'">Carregar '+esc(F[k].toLowerCase())+'</button>')+'</div>';}
 _render(){
  const oldApp=this._root.querySelector(".app"),priorScroll=oldApp?.scrollTop||0,oldMatrix=this._root.querySelector(".matrix"),matrixScroll=oldMatrix?{left:oldMatrix.scrollLeft,top:oldMatrix.scrollTop}:null;
  this._chartSnapshot=null;this._bridgeSnapshot=null;
  const priorFocus=this._root.activeElement,comboField=this._combo?.field;
  const comboFocus=comboField&&priorFocus?.dataset?.comboSearch===comboField?{field:comboField,kind:"search",caret:priorFocus.selectionStart}:comboField&&priorFocus?.dataset?.filterOption===comboField?{field:comboField,kind:"option",id:priorFocus.dataset.filterId}:null;
  this._actions=[];
  try{const m=build(this._getBinding(),this.explorerConfig);this._model=m;
   if(!m.records.length){this._root.innerHTML='<style>'+css+'</style><div class="app" role="region" aria-label="Análise exploratória de G&A" tabindex="0"><h1>'+esc(this.widgetTitle)+'</h1><div class="error">Aguardando dados do indicador G&A no SAC, ou sem registros nos filtros da origem.'+(m.skipped?' '+m.skipped+' registros sem valor bruto/período válido.':"")+'</div></div>';return;}
   const s=this._s,periods=m.periods,available=m.available,actualPeriods=m.actualPeriods?.length?m.actualPeriods:periods,mode=activeMode(m.cfg);for(const k of K)if(!this._needs(k))this._requests.delete(k);
   if(!periods.includes(s.from))s.from=actualPeriods[0];if(!periods.includes(s.to))s.to=actualPeriods.at(-1);if(!periods.includes(s.a))s.a=actualPeriods.at(-2)||actualPeriods.at(-1);if(!periods.includes(s.b))s.b=actualPeriods.at(-1);
   if(s.page==="supplier"&&this._supplierScopeMissing()){
    this._root.innerHTML='<style>'+css+'</style><div class="app" role="region" aria-label="Análise de fornecedores G&A" tabindex="0"><h1>'+esc(this.widgetTitle)+'</h1><nav class="tabs" aria-label="Visões de análise">'+NAV.map(k=>'<button data-page="'+k+'" aria-pressed="'+(s.page===k)+'">'+esc(F[k])+'</button>').join("")+'</nav><div class="notice">Para aplicar as exclusões configuradas na análise de fornecedores, o SAC precisa enviar o Grupo de conta detalhado (G4_O). Inclua essa dimensão no feed e selecione sua apresentação plana. Totais de grupo agregados não permitem separar os grupos excluídos. As demais visões continuam disponíveis.</div>'+(this._needs("group")?this._notice("group"):"")+'</div>';return;
   }
   const vp=periods.filter(p=>p>=s.from&&p<=s.to),filters=this._filters(),rows=filter(this._scopeRecords(m.records),[...filters,...s.path],s.query),totalNode={...scenarioSeries(rows),records:rows},totals=totalNode.months;
   this._current=rows;this._visiblePeriods=vp;this._totalNode=totalNode;
   if(s.page==="executive"){
    if(!available.includes(s.dimension))s.dimension=available.includes("group")?"group":available[0];s.focus=s.dimension;
    this._root.innerHTML=this._executiveView(rows);
    if(comboFocus&&this._combo?.field===comboFocus.field){this._focusCombo(comboFocus.kind,comboFocus.id);if(comboFocus.kind==="search"){const input=this._root.querySelector('[data-combo-search="'+comboFocus.field+'"]');try{input?.setSelectionRange?.(comboFocus.caret,comboFocus.caret);}catch(_){}}}
    return;
   }
   const rootExists=available.includes(s.page);if(!available.includes(s.dimension))s.dimension=available[0];
   if(s.next&&(!available.includes(s.next)||s.next===s.dimension||s.path.some(f=>f.field===s.next)))s.next=available.find(k=>k!==s.dimension&&!s.path.some(f=>f.field===k))||"";
   const allItems=aggregate(rows,s.dimension,vp),analysisCfg=this._analysisCfg(),materiality=applyMateriality(allItems,s,analysisCfg),list=materiality.visible,delta=g=>comparisonFor(g,s,m.cfg).delta;
   const magnitude=g=>Number.isFinite(delta(g))?Math.abs(delta(g)):-Infinity;
   list.sort((a,b)=>s.sort==="name"?a.label.localeCompare(b.label,"pt-BR"):s.sort==="current"?Math.abs(periodValue(b.months,s.b)||0)-Math.abs(periodValue(a.months,s.b)||0):magnitude(b)-magnitude(a));
   const controls=K.filter(k=>available.includes(k)).map(k=>this._comboControl(k)).join("")+this._executiveClassControl();
   const metrics=contextMetrics(totalNode,vp,s,m.cfg),c=metrics.comparison;
   if(s.page==="supplier"&&s.dimension==="supplier"&&rootExists){
    this._root.innerHTML=this._supplierView(rows,vp,controls);
    if(comboFocus&&this._combo?.field===comboFocus.field){this._focusCombo(comboFocus.kind,comboFocus.id);if(comboFocus.kind==="search"){const input=this._root.querySelector('[data-combo-search="'+comboFocus.field+'"]');try{input?.setSelectionRange?.(comboFocus.caret,comboFocus.caret);}catch(_){}}}
    if(this._needs("account")&&bool(m.cfg.autoAccountDetail)&&!this._requests.has("account"))Promise.resolve().then(()=>this._load("account"));
    return;
   }
   const card=(label,value,note,cl="")=>'<div class="card"><span>'+esc(label)+'</span><b class="'+cl+'">'+esc(value)+'</b><small>'+esc(note)+'</small></div>';
   const cards=this._kpis(totalNode);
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
   this._root.innerHTML='<style>'+css+'</style><div class="app" role="region" aria-label="Análise exploratória de G&A" tabindex="0"><div class="head"><div><h1>'+esc(this.widgetTitle)+'</h1><div class="muted">'+esc(m.cfg.currencyLabel)+' · reais · '+esc(m.sourceLabel)+(m.measure?' · '+esc(m.measure):"")+(m.scenario?' · '+esc(m.scenario):"")+' · v1.0.20</div></div><button data-action="csv">Exportar tabela CSV</button></div>'+
    '<nav class="tabs" aria-label="Visões de análise">'+NAV.map(k=>'<button data-page="'+k+'" aria-pressed="'+(s.page===k)+'">'+esc(F[k])+'</button>').join("")+'</nav><div class="controls">'+controls+'</div><div class="controls">'+this._select("Exibir a partir de","from",periods,s.from)+this._select("Exibir até","to",periods,s.to)+(mode==="months"?this._select("Mês de referência","a",periods,s.a):"")+this._select("Mês de análise","b",periods,s.b)+'<label>Buscar nos dados e histórico<input type="search" aria-label="Buscar nos dados e histórico" data-control="query" value="'+esc(s.query)+'" placeholder="Texto ou código"></label><button data-action="clear">Limpar filtros</button></div>'+notices+
    (rootExists?cards+'<details class="ytd-summary" '+(s.ytdOpen?'open':"")+'><summary>Acumulado no ano (YTD) · '+esc(rangeNote)+' · expandir/recolher</summary><div class="cards">'+ytdCards+'</div></details><div class="bread">'+bread+'</div><div class="controls">'+this._select("Agrupar por","dimension",available.filter(k=>!s.path.some(f=>f.field===k)).map(k=>({id:k,label:F[k]})),s.dimension)+this._select("Quebrar por","next",available.filter(k=>k!==s.dimension&&!s.path.some(f=>f.field===k)).map(k=>({id:k,label:F[k]})),s.next,"Sem quebra")+this._select("Ordenar por","sort",[{id:"delta",label:"Maior variação absoluta"},{id:"current",label:"Maior valor no mês de análise"},{id:"name",label:"Nome"}],s.sort)+'<button data-action="details">Ver registros do contexto</button></div>'+
    (this._materialityNote(materiality)?'<p class="note" role="status">'+esc(this._materialityNote(materiality))+'</p>':"")+this._materialityControls()+'<div class="insights"><section class="panel evolution-panel"><h2>'+esc(title(s))+'</h2><p class="note">'+esc(labels.length?labels.join(" · "):"Somatório dos itens do contexto")+'</p>'+this._chart(vp,totalNode)+'</section></div><div class="analysis-grid">'+bridge+ranking+'</div>'+'<p class="note">Participação = delta do item ÷ delta total do contexto × 100. Os percentuais podem ultrapassar 100% ou ser negativos quando aumentos e reduções se compensam.</p><div class="wraphead"><h2>Matriz mensal · '+esc(F[s.dimension])+'</h2><span class="muted">'+list.length+' itens · clique no cabeçalho para ordenar; + abre a quebra; o nome explora o item</span></div><section class="panel matrix">'+table+'</section><p class="note">Valores em reais. Filtros listam apenas itens com movimento no indicador recebido e no contexto selecionado. O escopo G&A deve estar definido na origem SAC. Comparações respeitam o modo configurado. O total exibido soma o intervalo da matriz; o YTD usa janeiro até o mês de análise no mesmo ano. Os registros mensais ausentes continuam indisponíveis. Nas análises de impacto, movimentos sem base entram pelo valor integral, sem percentual contra a base.'+(m.skipped?' '+m.skipped+' registros sem valor/período válido foram excluídos.':"")+(m.suppressed?' '+m.suppressed+' totais sobrepostos ao detalhe foram desconsiderados.':"")+'</p>'+(s.details?this._details():""):
    '<div class="error">Inclua '+esc(F[s.page])+' no feed e configure seu campo no painel de estilo.</div>')+'</div>';
   if(comboFocus&&this._combo?.field===comboFocus.field){this._focusCombo(comboFocus.kind,comboFocus.id);if(comboFocus.kind==="search"){const input=this._root.querySelector('[data-combo-search="'+comboFocus.field+'"]');try{input?.setSelectionRange?.(comboFocus.caret,comboFocus.caret);}catch(_){}}}
   if(needAccount&&bool(m.cfg.autoAccountDetail)&&!this._requests.has("account"))Promise.resolve().then(()=>this._load("account"));
  }catch(e){this._root.innerHTML='<style>'+css+'</style><div class="app" role="region" aria-label="Análise exploratória de G&A" tabindex="0"><h1>'+esc(this.widgetTitle)+'</h1><div class="error"><b>Configuração dos dados</b><p>'+esc(e.message)+'</p></div></div>';}
  finally{
   const app=this._root.querySelector(".app");if(app)app.scrollTop=priorScroll;
   const matrix=this._root.querySelector(".matrix");if(matrix&&matrixScroll){matrix.scrollLeft=matrixScroll.left;matrix.scrollTop=matrixScroll.top;}
   this._scheduleLayout(true);
  }
 }
 _executiveClassControl(){return this._model?.aliases.executiveClass?this._comboControl("executiveClass"):"";}
 _segregationView(separation,state,kind="period"){
  if(!separation.enabled)return kind==="period"?'<p class="notice segregation-setup">'+esc(separation.reason)+'</p>':"";
  const report=kind==="period"?separation.period:separation.monthly,cfg=this._analysisCfg(),shown=v=>this._execMoney(v),basis=kind==="period"?(report.total.basis==="budget"?"Orçado":"Realizado AA"):(report.total.mode==="budget"?"Orçado "+this._pl(state.b):"Realizado "+this._pl(state.a)),range=kind==="period"?this._pl(state.from)+" a "+this._pl(state.to):"Realizado "+this._pl(state.b)+" − "+basis;
  const metric=(label,c)=>'<article class="exec-kpi"><span>'+esc(label)+'</span><b>'+esc(shown(c.delta))+'</b><small>'+esc("Realizado "+shown(c.b)+" · "+basis+" "+shown(c.a))+'</small></article>';
  const categoryRows=report.rows.map(g=>'<tr><td><button class="segregation-link" data-exec-drill="'+this._execAction("executiveClass",g)+'">'+esc(g.label)+'</button><small>'+esc(g.ids.length+" classificação(ões) recebida(s)")+'</small></td><td>'+esc(shown(g.comparison.b))+'</td><td>'+esc(shown(g.comparison.a))+'</td><td>'+esc(shown(g.comparison.delta))+'</td></tr>').join('');
  const unknownRow=report.hasUnknown?'<tr class="segregation-unknown"><td>Sem classificação detalhada</td><td>'+esc(shown(report.unknown.b))+'</td><td>'+esc(shown(report.unknown.a))+'</td><td>'+esc(shown(report.unknown.delta))+'</td></tr>':"";
  const table=categoryRows||unknownRow?'<div class="segregation-table-wrap"><table class="segregation-table"><thead><tr><th>Efeito</th><th>Realizado</th><th>'+esc(basis)+'</th><th>Desvio</th></tr></thead><tbody>'+categoryRows+unknownRow+'</tbody></table></div>':'<p class="note">Nenhum lançamento dos grupos segregados neste contexto.</p>';
  const reconciliation=report.reconciled?(report.complete?"Conciliação: gerencial "+shown(report.managerial.delta)+" + efeitos segregados "+shown(report.effects.delta)+(report.hasUnknown?" + sem classificação "+shown(report.unknown.delta):"")+" = consolidado "+shown(report.total.delta)+".":"Conciliação dos valores recebidos de Realizado: gerencial "+shown(report.received.managerial.b)+" + segregados "+shown(report.received.effects.b)+" + sem classificação "+shown(report.received.unknown.b)+" = consolidado "+shown(report.total.b)+". Os desvios por recorte aguardam classificação completa."):"Conciliação indisponível: confira a cobertura do Realizado e da base no período comparado.";
  const pending=!report.complete?'<p class="notice">'+esc(separation.reason+" Os valores abaixo conciliam o que foi recebido; os focos gerenciais exigem classificação detalhada nas bases comparadas.")+'</p>':"";
  return'<section class="panel segregation-panel"><div class="exec-heading"><div><h2>'+esc(kind==="period"?"Efeitos segregados · fora dos focos do período":"Efeitos segregados · comparação mensal")+'</h2><p class="note">'+esc(range)+'</p></div><span class="segregation-tag">G&A consolidado preservado</span></div><p class="note">'+esc("Grupos separados: "+(separation.terms.join('; ')||"nenhum")+". A classificação vem da dimensão calculada do SAC; estes efeitos são apresentados à parte dos focos gerenciais.")+'</p>'+pending+'<div class="segregation-kpis">'+metric("Desvio gerencial",report.managerial)+metric("Desvio dos efeitos segregados",report.effects)+metric("Desvio consolidado",report.total)+'</div>'+table+'<p class="segregation-reconciliation">'+esc(reconciliation)+'</p></section>';
 }
 _execAction(field,item){const index=this._executiveActions.length;this._executiveActions.push({field,id:item.id,ids:item.ids,label:item.label});return index;}
 _execMoney(value){return Number.isFinite(value)?"R$ "+money(value,false):"—";}
 _execPct(value){return Number.isFinite(value)?(value>0?"+":"")+money(value,false,true):"Sem base percentual";}
 _executiveView(rows){
  const s=this._s,m=this._model,cfg={...this._analysisCfg(),_executiveCoverageIssues:executiveFilterIssues(m.records,[...this._filters(),...s.path])},dimensions=["costCenter","account","group","executiveClass"].filter(k=>m.available.includes(k)),dimension=dimensions.includes(s.executiveDimension)?s.executiveDimension:dimensions.includes(cfg.executiveDriverDimension)?cfg.executiveDriverDimension:dimensions[0]||"account",n=positiveInt(cfg.executiveTopN,5),sign=bool(cfg.invertSign)?-1:1;
  const e=executiveModel(rows,s,cfg,dimension);if(!m.aliases.supplier||!m.aliases.group&&groupExclusionList(cfg.supplierExcludedGroups).length||cfg._executiveCoverageIssues.actual)e.suppliers={available:false,reason:cfg._executiveCoverageIssues.actual||"Inclua Fornecedor e Grupo de conta para construir o resumo com as exclusões configuradas."};const separation=executiveSeparation(rows,s,cfg,dimension,s.executiveCompareMode||(cfg.budgetMember?"budget":"months")),focusModel=separation.enabled?separation.managerial:e,investigation=separation.enabled?separation.investigation:executiveInvestigation(rows,s,cfg,dimension,s.executiveCompareMode||(cfg.budgetMember?"budget":"months"));e.investigation=investigation;e.separation=separation;this._executiveSnapshot=e;this._executiveActions=[];this._matrixRows=[];this._matrixInput=null;
  const moneyShown=value=>this._execMoney(value),percent=value=>this._execPct(value),range=this._pl(s.from)+" a "+this._pl(s.to),basis=e.current.basis==="budget"?"Orçado":"mesmo intervalo do ano anterior",tone=c=>cfg.deltaPolarity==="neutral"||c.rawDelta===null?"":this._good(c.rawDelta),short=c=>c.available?percent(c.pct)+" vs "+basis:c.status;
  const mini=(label,c)=>'<div class="exec-line"><span class="exec-icon '+tone(c)+'" aria-hidden="true">'+(c.available?c.delta===0?"=":"R$":"—")+'</span><div><strong class="'+tone(c)+'">'+esc(label+": "+(c.available?percent(c.pct):"Sem comparação"))+'</strong><small>'+esc(c.available?moneyShown(c.delta)+" de desvio vs "+basis:c.status)+'</small></div></div>';
  const focusComparison=basis==="Orçado"?"Realizado − Orçado":"Realizado − Realizado AA";
  const focus=focusModel.adverse.length?focusModel.adverse.slice(0,3):focusModel.current.available?[]:focusModel.spend.slice(0,3),focusLabel=focusModel.adverse.length?(separation.enabled?"Maiores desvios gerenciais desfavoráveis · ":"Maiores desvios desfavoráveis · ")+focusComparison:focusModel.current.available?"Sem focos detalhados com desvio desfavorável":"Maiores gastos · comparação indisponível";
  const focusHtml=focus.map((entry,i)=>'<div class="exec-focus"><span class="exec-icon" aria-hidden="true">'+(i+1)+'</span><button data-exec-drill="'+this._execAction(dimension,entry.item)+'">'+esc(entry.item.label)+'<small>'+esc(focusModel.adverse.length?"Desvio "+moneyShown(entry.comparison.delta)+" ("+percent(entry.comparison.pct)+")":moneyShown(entry.comparison.b)+" realizado")+'</small><small>'+esc("Realizado "+moneyShown(entry.comparison.b)+" · "+basis+" "+moneyShown(entry.comparison.a))+'</small></button></div>').join('')||'<p class="exec-empty">'+esc(focusModel.current.available?"Nenhum item detalhado com desvio desfavorável no período.":(separation.reason||"Inclua a dimensão detalhada para localizar os focos."))+'</p>';
  let trendNote=e.trend.code==="missing"?"São necessários seis meses consecutivos com registro para comparar as médias.":"Média dos últimos 3 meses: "+moneyShown(e.trend.recent)+"; dos 3 anteriores: "+moneyShown(e.trend.previous)+". "+percent(e.trend.pct)+" de variação.";
  const strip='<div class="exec-strip"><section><h2>O STATUS</h2><p class="exec-caption">Métricas de impacto · '+esc(basis)+'</p>'+mini("Período",e.current)+mini("Acumulado YTD",e.year)+'<div class="exec-line"><span class="exec-icon" aria-hidden="true">M</span><div><strong>'+esc(this._pl(s.b)+": "+moneyShown(e.month.b))+'</strong><small>'+esc(e.mom.delta===null?"Sem comparação com o mês anterior":percent(e.mom.pct)+" vs "+this._pl(e.previousPeriod)+" · "+moneyShown(e.mom.delta))+'</small></div></div></section><section><h2>OS FOCOS</h2><p class="exec-caption">'+esc(F[dimension]+" · "+range+" · "+focusLabel)+'</p>'+focusHtml+'</section><section><h2>A TENDÊNCIA</h2><p class="exec-caption">Direção dos gastos · análise em '+esc(this._pl(s.b))+'</p><div class="exec-line"><span class="exec-icon" aria-hidden="true">T</span><div><strong>'+esc("Tendência: "+e.trend.label)+'</strong><small>'+esc(trendNote)+'</small></div></div><p class="note">'+esc(e.streak?"Há desvios desfavoráveis em cada um dos três meses recentes contra "+basis+". Priorize a revisão da recorrência.":"O sinal de tendência mede o ritmo do gasto; a comparação orçamentária é apresentada separadamente.")+'</p></section></div>';
  const card=(label,value,note,cl="")=>'<article class="exec-kpi"><span>'+esc(label)+'</span><b class="'+cl+'">'+esc(value)+'</b><small>'+esc(note)+'</small></article>';
  const kpis='<div class="exec-kpis">'+card("Realizado no período",moneyShown(e.current.b),e.current.actual.complete?range:range+" · cobertura parcial")+card((e.current.basis==="budget"?"Orçado no período":"Realizado no mesmo intervalo AA"),moneyShown(e.current.a),e.current.base.complete?"Base de comparação do período":"Cobertura incompleta da base")+card("Desvio do período",moneyShown(e.current.delta),short(e.current),tone(e.current))+card("Desvio acumulado YTD",moneyShown(e.year.delta),"jan a "+this._pl(s.b)+" · "+short(e.year),tone(e.year))+'</div>';
  const narrative=e.current.available?"O realizado de "+moneyShown(e.current.b)+" apresenta desvio de "+moneyShown(e.current.delta)+" ("+percent(e.current.pct)+") contra "+basis+" no período. ":"O realizado recebido para o período é "+moneyShown(e.current.b)+". A comparação está indisponível: "+e.current.status+". ";
  const focused=focusModel.adverse[0]?(separation.enabled?"O principal foco gerencial em ":"O principal foco em ")+F[dimension]+" é "+focusModel.adverse[0].item.label+", com "+moneyShown(focusModel.adverse[0].comparison.delta)+" de desvio.":"A composição por gasto e o resumo de fornecedores ajudam a priorizar a investigação.";
  const commentary='<div class="exec-intro"><b>Leitura executiva.</b> '+esc(narrative+focused)+(focusModel.top3AdversePct!==null?' '+esc("Os três maiores focos representam "+money(focusModel.top3AdversePct,false,true)+" dos desvios desfavoráveis brutos."):"")+'</div>';
  const investigationBasis=investigation.mode==="budget"?(separation.enabled?"Orçado gerencial ":"Orçado ")+this._pl(s.b):(separation.enabled?"Realizado gerencial ":"Realizado ")+this._pl(s.a),investigationActual=(separation.enabled?"Realizado gerencial ":"Realizado ")+this._pl(s.b),investigationLabel=investigationActual+" − "+investigationBasis;
  const driverBlock=(entries,label)=>'<section class="panel"><h2>'+esc(label)+'</h2><p class="note">'+esc(F[dimension]+" · "+investigationLabel)+'</p><div class="exec-list">'+(entries.slice(0,n).map(entry=>'<button class="exec-row" data-exec-drill="'+this._execAction(dimension,entry.item)+'"><span>'+esc(entry.item.label)+'</span><strong class="'+tone(entry.comparison)+'">'+esc(moneyShown(entry.comparison.delta))+'</strong><small>'+esc(investigationActual+": "+moneyShown(entry.comparison.b)+" · "+investigationBasis+": "+moneyShown(entry.comparison.a)+" · "+percent(entry.comparison.pct))+'</small></button>').join('')||'<p class="exec-empty">'+esc(investigation.driverAggregate?"Dimensão agregada: envie o detalhe nas duas bases para comparar os itens.":investigation.comparison.available?"Nenhum desvio deste tipo nos meses selecionados.":investigation.comparison.status)+'</p>')+'</div></section>';
  const drivers='<div class="exec-heading"><h2>Onde investigar</h2>'+this._select("Explorar desvios por","executiveDimension",dimensions.map(k=>({id:k,label:F[k]})),dimension,"",!dimensions.length)+'</div><div class="exec-comparison-switch" role="group" aria-label="Comparação dos desvios"><button data-exec-mode="budget" aria-pressed="'+(investigation.mode==="budget")+'">Realizado × Orçado · mesmo mês</button><button data-exec-mode="months" aria-pressed="'+(investigation.mode==="months")+'">Realizado × Realizado · meses selecionados</button></div><div class="controls">'+(investigation.mode==="months"?this._select("Mês de referência dos desvios","a",m.periods,s.a):"")+this._select("Mês de análise dos desvios","b",m.periods,s.b)+'</div><div class="exec-investigation-context"><strong>'+esc(investigationLabel)+'</strong>'+esc(investigation.comparison.available?investigationActual+": "+moneyShown(investigation.comparison.b)+" · "+investigationBasis+": "+moneyShown(investigation.comparison.a)+" · desvio: "+moneyShown(investigation.comparison.delta)+" ("+percent(investigation.comparison.pct)+")":investigation.comparison.status)+'<br>Esta chave altera os quadros abaixo. Os indicadores e os focos acima mantêm o período de exibição. Com a classificação executiva configurada, os quadros mostram o gerencial e os efeitos segregados aparecem abaixo.</div><div class="exec-grid">'+driverBlock(investigation.adverse,"Desvios desfavoráveis")+driverBlock(investigation.favorable,"Compensações observadas")+'</div>';
  const groupRows=(e.current.actual.issue?[]:e.groups).slice(0,n).map(g=>'<button class="exec-row" data-exec-drill="'+this._execAction("group",g)+'"><span>'+esc(g.label)+'</span><strong>'+esc(moneyShown(g.total*sign))+'</strong><small>'+esc(e.current.b>0?money(g.total*sign/e.current.b*100,false,true)+" do realizado líquido no período":"Participação indisponível")+'</small></button>').join('');
  const positives=e.drivers.reduce((n,x)=>n+Math.max(0,x.comparison.delta??0),0),negatives=e.drivers.reduce((n,x)=>n+Math.min(0,x.comparison.delta??0),0),comparableSum=e.drivers.filter(x=>x.comparison.available).reduce((n,x)=>n+x.comparison.delta,0),reconciled=e.current.available&&Math.abs(comparableSum-e.current.delta)<.01;
  const decomposition='<section class="panel"><h2>Composição consolidada do gasto e do desvio</h2><div class="exec-list">'+(groupRows||'<p class="exec-empty">Sem detalhe de Grupo de conta no recorte.</p>')+'</div><div class="exec-total-split"><div><span>Desvios positivos por '+esc(F[dimension])+'</span><b>'+esc(e.current.available?moneyShown(positives):"—")+'</b></div><div><span>Desvios negativos</span><b>'+esc(e.current.available?moneyShown(negatives):"—")+'</b></div><div><span>Desvio líquido do contexto</span><b>'+esc(moneyShown(e.current.delta))+'</b></div></div><p class="note">'+esc(reconciled?"O detalhe concilia com o desvio líquido. Os rankings usam desvios brutos para mostrar compensações.":"O detalhe pode estar agregado ou incompleto. Confira o nível da dimensão para conciliar com o contexto.")+'</p></section>';
  const evolution='<section class="panel evolution-panel"><h2>Evolução e ritmo do gasto</h2><p class="note">'+esc(range+" · selecione um mês no gráfico para ver os valores recebidos")+'</p>'+(e.current.actual.issue?'<p class="exec-empty">'+esc(e.current.actual.issue)+'</p>':this._chart(e.periods,e.node))+'</section>';
  let suppliersHtml;
  if(!m.aliases.supplier)suppliersHtml='<p class="exec-empty">Inclua Fornecedor no feed do SAC para gerar esse resumo.</p>';
  else if(!m.aliases.group&&groupExclusionList(cfg.supplierExcludedGroups).length)suppliersHtml='<p class="exec-empty">Inclua Grupo de conta para aplicar as exclusões configuradas no resumo de fornecedores.</p>';
  else if(!e.suppliers.available)suppliersHtml='<p class="exec-empty">'+esc(e.suppliers.reason)+'</p>';
  else{
   const f=e.suppliers,closing=supplierClosingReview(rows,s.b,cfg),closingSummary='<div class="exec-closing-summary"><div><b>Fechamento de '+esc(this._pl(s.b))+'</b><br>'+esc(closing.available?closing.candidates.length+" fornecedores para conferir · diferença indicativa "+moneyShown(closing.gap)+". Confira nota, provisão ou mudança do serviço.":closing.reason)+'</div><button data-exec-open-closing>Conferir fechamento</button></div>',maximum=f.top[0]?.total*sign||1;
   const supplierRows=f.top.map(g=>'<button class="exec-row" data-exec-drill="'+this._execAction("supplier",g)+'"><span>'+esc(g.label)+'</span><strong>'+esc(moneyShown(g.total*sign))+'</strong><small>'+esc(f.allPositive>0?money(g.total*sign/f.allPositive*100,false,true)+" dos saldos positivos do recorte":"Participação indisponível")+'</small><span class="supplier-track" aria-hidden="true"><i style="width:'+Math.max(0,g.total*sign/maximum*100)+'%"></i></span></button>').join('');
   const alertRows=f.alerts.slice(0,n).map(entry=>'<button class="exec-row" data-exec-drill="'+this._execAction("supplier",entry.item)+'"><span>'+esc(entry.item.label)+'</span><strong>'+esc(moneyShown(entry.behavior.current))+'</strong>'+this._supplierBadge(entry.behavior)+'<small>'+esc(entry.behavior.baseline!==null?"Padrão "+moneyShown(entry.behavior.baseline)+" · desvio "+percent(entry.behavior.deviationPct)+" · "+entry.behavior.trend:entry.behavior.trend+" · sem percentual contra base ausente")+'</small></button>').join('');
   const products=m.aliases.product?f.products.map(g=>'<button class="exec-row" data-exec-drill="'+this._execAction("product",g)+'"><span>'+esc(g.label)+'</span><strong>'+esc(moneyShown(g.total*sign))+'</strong></button>').join(''):'<p class="exec-empty">Inclua Produto para identificar o que foi contratado.</p>';
   suppliersHtml='<p class="exec-scope">'+esc("Recorte de fornecedores: "+(f.exclusions.length?"exclui "+f.exclusions.join('; '):"sem grupos excluídos")+". Este recorte não altera o resultado geral de G&A acima.")+'</p><div class="exec-kpis">'+card("Gasto no recorte de fornecedores",moneyShown(f.total),"Realizado líquido no intervalo")+card("Fornecedores identificados",String(f.identified.length),"Com movimento no intervalo")+card("Concentração no Top 5",f.top5Pct===null?"—":money(f.top5Pct,false,true),"Top 10: "+(f.top10Pct===null?"—":money(f.top10Pct,false,true))+" · sobre saldos positivos")+card("Pontos de atenção no mês",String(f.alerts.length),"Novos, reativados, acima do padrão ou alta recorrente")+'</div>'+closingSummary+'<div class="exec-grid"><section class="panel"><h2>Principais fornecedores por gasto</h2><p class="note">'+esc(range)+'</p><div class="exec-list">'+(supplierRows||'<p class="exec-empty">Sem fornecedores identificados com gasto positivo.</p>')+'</div></section><section class="panel"><h2>Sinais que pedem revisão</h2><p class="note">'+esc(this._pl(s.b)+" · padrão do próprio fornecedor, não uma conclusão sobre causa")+'</p><div class="exec-list">'+(alertRows||'<p class="exec-empty">Nenhum fornecedor identificado atende aos critérios de atenção no mês.</p>')+'</div></section></div><div class="exec-grid"><section class="panel"><h2>Produtos e serviços relevantes</h2><div class="exec-list">'+(products||'<p class="exec-empty">Sem gasto positivo detalhado por Produto.</p>')+'</div></section><section class="panel"><h2>Cobertura e novos movimentos</h2><div class="exec-mini-metrics"><div><span>Sem fornecedor identificado</span><b>'+esc(moneyShown(f.missing))+'</b></div><div><span>Novos / reativados no mês</span><b>'+f.newItems.length+'</b></div><div><span>Gasto desses movimentos</span><b>'+esc(moneyShown(f.newAmount))+'</b></div></div><p class="note">Valores sem fornecedor não entram no ranking de fornecedores identificados. Novos/reativados não recebem taxa de crescimento contra uma base ausente. Reduções e créditos não confirmam saving.</p><button data-exec-open-suppliers>Abrir análise de fornecedores</button></section></div>';
  }
  const quality=[];
  if(!e.current.actual.complete)quality.push(e.current.actual.issue||"Realizado: "+e.current.actual.missing.length+" mês(es) sem cobertura na origem no intervalo selecionado.");
  if(!e.current.base.complete)quality.push(e.current.base.issue||(e.current.basis==="budget"?"Orçado":"Ano anterior")+": "+e.current.base.missing.length+" mês(es) sem cobertura. O desvio do período não é calculado.");
  if(e.driverAggregate)quality.push("Há totais agregados em "+F[dimension]+". Os itens não recebem classificação de desvio até a dimensão estar detalhada.");
  if(!e.year.available)quality.push("Comparação YTD indisponível ou parcial. Confira os meses desde janeiro até o mês de análise.");
  if(m.budgetError)quality.push(m.budgetError);
  if(m.skipped)quality.push(m.skipped+" registros sem período/valor válido ficaram fora da análise.");
  if(e.trend.code==="missing")quality.push("A tendência não é classificada sem seis meses consecutivos com registro.");
  const qualityHtml='<section class="panel"><h2>Qualidade e limites da leitura</h2><ul class="exec-health">'+(quality.length?quality.map(t=>'<li class="warn">'+esc(t)+'</li>').join(''):'<li>As janelas comparadas têm cobertura mensal na base recebida.</li>')+'<li>'+esc("G&A geral sem fornecedor identificado no período: "+moneyShown(e.unassigned)+". O bloco de fornecedores aplica suas exclusões antes de apresentar esse valor.")+'</li></ul><p class="note">Cobertura significa presença de meses na origem recebida; não certifica que o SAC enviou todos os documentos. Comentários identificam movimentos, sem atribuir causas de preço, volume ou escopo.</p></section>';
  const audit='<details class="exec-audit"><summary>Critérios do resumo e bases de comparação</summary><p>O resumo geral respeita o indicador de origem, os filtros e o intervalo de exibição. Com Orçado configurado, compara o mesmo intervalo Realizado × Orçado; sem Orçado, usa o mesmo intervalo do ano anterior. O YTD cobre janeiro até o mês de análise. Falta de cobertura mensal na origem impede a comparação, sem converter uma base ausente em orçamento zero.</p><p>Quando a origem tem cobertura do mês, ausência de lançamento no contexto filtrado representa zero para o agregado e seus drivers. A tendência é conservadora: exige seis meses com registro e compara a média dos três últimos com os três anteriores; tolerância configurada: '+esc(String(cfg.executiveTrendPercent))+'%. Os gráficos e detalhes mantêm suas lacunas.</p><p>O denominador dos focos é a soma dos desvios desfavoráveis brutos. A concentração de fornecedores usa saldos positivos do período, inclui o saldo positivo sem fornecedor no denominador e separa a falta de identificação. As exclusões do painel afetam apenas o bloco de fornecedores. Fornecedores novos/reativados e desvios contra o padrão são sinais de triagem. Nenhuma projeção de fechamento é inferida.</p><p>'+esc("Versão: "+(m.scenario||"Realizado")+" · orçamento: "+(m.budgetScenario||"não recebido")+" · último mês Realizado recebido: "+this._pl(m.actualPeriods?.at(-1))+" · "+m.suppressed+" totais sobrepostos ao detalhe desconsiderados.")+'</p></details>';
  return'<style>'+css+'</style><div class="app" role="region" aria-label="Resumo executivo G&A" tabindex="0"><div class="head"><div><h1>'+esc(this.widgetTitle)+'</h1><div class="muted">'+esc(m.cfg.currencyLabel)+' · reais · '+esc(m.sourceLabel)+' · v1.0.20</div></div><button data-action="csv">Exportar resumo CSV</button></div><nav class="tabs" aria-label="Visões de análise">'+NAV.map(k=>'<button data-page="'+k+'" aria-pressed="'+(s.page===k)+'">'+esc(F[k])+'</button>').join('')+'</nav><h2 class="exec-title">Resumo executivo</h2><p class="exec-subtitle">'+esc(range+" · mês de análise: "+this._pl(s.b)+" · base: "+basis)+'</p><div class="controls">'+K.filter(k=>m.available.includes(k)).map(k=>this._comboControl(k)).join('')+(m.aliases.product?this._comboControl("product"):"")+this._executiveClassControl()+'</div><div class="controls">'+this._select("Exibir a partir de","from",m.periods,s.from)+this._select("Exibir até","to",m.periods,s.to)+this._select("Mês de análise","b",m.periods,s.b)+'<label>Buscar nos dados e histórico<input type="search" aria-label="Buscar nos dados e histórico" data-control="query" value="'+esc(s.query)+'" placeholder="Nome, conta ou código"></label><button data-action="clear">Limpar filtros</button></div>'+kpis+commentary+strip+this._segregationView(separation,s)+drivers+this._segregationView(separation,s,"monthly")+'<div class="exec-grid">'+decomposition+evolution+'</div><section class="exec-suppliers"><div class="exec-heading"><h2>Resumo de fornecedores</h2><button data-exec-open-suppliers>Explorar fornecedores</button></div>'+suppliersHtml+'</section>'+qualityHtml+audit+'</div>';
 }

 _supplierClosingView(rows){
  const s=this._s,m=this._model,cfg={...this._analysisCfg(),_executiveCoverageIssues:executiveFilterIssues(m.records,[...this._filters(),...s.path])},review=supplierClosingReview(rows,s.b,cfg);
  if(!m.aliases.supplier)Object.assign(review,{available:false,reason:"Inclua Fornecedor no feed para conferir o fechamento.",candidates:[]});
  this._closingSnapshot=review;
  const filterValue=s.supplierClosingFilter||"",entries=review.candidates.filter(e=>!filterValue||(filterValue==="missing"?["missing","zero"].includes(e.code):e.code===filterValue));this._closingVisible=entries;
  const title='<div class="supplier-heading"><div><h2>Conferência de fechamento · '+esc(this._pl(s.b))+'</h2><p class="note">Fornecedores recorrentes sem lançamento, com valor reduzido ou com crédito no mês de análise.</p></div>'+(review.available?'<button data-closing-csv>Exportar conferência CSV</button>':'')+'</div>';
  if(!review.available)return'<section class="panel supplier-closing">'+title+'<p class="notice">'+esc(review.reason)+'</p></section>';
  const metric=(label,value,note)=>'<article class="exec-kpi"><span>'+esc(label)+'</span><b>'+esc(value)+'</b><small>'+esc(note)+'</small></article>',money=v=>this._execMoney(v);
  const metrics='<div class="exec-kpis">'+metric("Fornecedores a conferir",String(review.candidates.length),review.entries.length+" recorrentes avaliados")+metric("Sem lançamento / zerados",String(review.missingCount),"Com recorrência nos meses anteriores")+metric("Abaixo da faixa habitual",String(review.lowCount),review.creditCount+" com crédito/estorno, avaliados à parte")+metric("Diferença indicativa",money(review.gap),"Até a mediana · não é provisão sugerida")+'</div>';
  const header='<div class="supplier-heading"><p class="note">'+esc("Histórico: "+this._pl(review.window[0])+" a "+this._pl(review.window.at(-1))+" · mês de análise: "+this._pl(s.b))+'. O intervalo do ranking não reduz a janela de fechamento.</p>'+this._select("Exibir na conferência","supplierClosingFilter",[{id:"missing",label:"Sem lançamento / zerado"},{id:"low",label:"Abaixo da faixa"},{id:"credit",label:"Crédito / estorno"}],filterValue,"Todos os pontos")+'</div>';
  const lines=entries.map(e=>'<tr><td><button class="closing-pick" data-supplier-pick="'+esc(e.item.id)+'">'+esc(e.item.label)+'</button><small>'+esc(e.item.id)+'</small></td><td><span class="closing-badge '+e.code+'">'+esc(e.label)+'</span><small>'+esc(e.action)+'</small></td><td>'+esc(money(e.baseline))+'<small>Faixa a partir de '+esc(money(e.lower))+'</small></td><td>'+esc(money(e.current))+'<small>'+esc(e.current===null?"Sem registro recebido":e.current===0?"Saldo líquido zero":"Saldo líquido recebido")+'</small></td><td>'+esc(money(e.gap))+'<small>'+esc(e.gap===null?"Estorno analisado separadamente":"Distância até a mediana")+'</small></td><td>'+e.positiveMonths+'/6<small>Último: '+esc(this._pl(e.lastPeriod))+'</small></td><td>'+esc(m.aliases.product?e.products.map(g=>g.label).join('; ')||"Sem detalhe":"Produto não recebido")+'</td></tr>').join('');
  const table=lines?'<div class="closing-table-wrap"><table class="closing-table"><thead><tr><th>Fornecedor · clique para detalhar</th><th>Sinal para conferência</th><th>Padrão mensal</th><th>Contabilizado no mês</th><th>Diferença indicativa</th><th>Recorrência</th><th>Produtos habituais</th></tr></thead><tbody>'+lines+'</tbody></table></div>':'<p class="note">Nenhum fornecedor atende ao filtro de conferência neste contexto. Isso não confirma que o fechamento esteja completo.</p>';
  return'<section class="panel supplier-closing" aria-label="Conferência de fechamento de fornecedores">'+title+metrics+header+table+'<details class="closing-method"><summary>Critérios da conferência</summary><p>Recorrente: gasto positivo em pelo menos 3 dos 6 meses anteriores, incluindo os dois últimos. O SAC precisa ter enviado os seis meses e o mês de análise. O padrão é a mediana; a faixa respeita a tolerância, a dispersão e a materialidade do fornecedor. A lista mostra ausências, valores zerados ou abaixo da faixa com diferença material; créditos ficam separados.</p><p>A diferença até a mediana é uma referência para investigação. Não identifica automaticamente nota fiscal ou provisão faltante e não recomenda contabilização. Confirme documentos, contratos, periodicidade do serviço, lançamentos e atualização da carga. Um mês parcial pode ampliar os alertas. Os filtros e as exclusões de fornecedores são respeitados.</p></details></section>';
 }
 _exportClosing(){const r=this._closingSnapshot;if(!r)return;const blob=new Blob([supplierClosingCsv(r,this._closingVisible)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="GA_conferencia_fornecedores_"+this._s.b+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
 _supplierBadge(behavior){return'<span class="supplier-signal '+behavior.code+'">'+esc(behavior.label)+'</span>';}
 _supplierSpark(node,periods){
  const sign=bool(this._model.cfg.invertSign)?-1:1,values=periods.map(p=>{const n=periodValue(node.months,p);return n===null?null:n*sign;}),finite=values.filter(Number.isFinite);if(!finite.length)return'<p class="note">Sem registros no intervalo.</p>';
  const min=Math.min(0,...finite),max=Math.max(1,...finite),points=[];let part=[];
  values.forEach((value,i)=>{if(value===null){if(part.length)points.push(part);part=[];}else part.push([i/(values.length-1||1)*280,85-(value-min)/(max-min)*75]);});if(part.length)points.push(part);
  return'<svg class="supplier-spark" viewBox="0 0 280 90" role="img" aria-label="Evolução mensal do gasto; lacunas preservadas"><line x1="0" x2="280" y1="86" y2="86" stroke="#dce5df"/>'+points.map(segment=>segment.length===1?'<circle cx="'+segment[0][0]+'" cy="'+segment[0][1]+'" r="3" fill="#59806c"/>':'<polyline points="'+segment.map(p=>p.join(',')).join(' ')+'"/>').join('')+'</svg>';
 }
 _supplierView(rows,periods,controls){
  const s=this._s,m=this._model,cfg=this._analysisCfg(),sign=bool(cfg.invertSign)?-1:1;
  // Supplier selection narrows products/detail/matrix; the peer ranking and KPIs
  // retain other filters, so the user can continue selecting suppliers.
  const peerFilters=[...this._filters(),...s.path].filter(f=>f.field!=="supplier"),peers=filter(this._scopeRecords(m.records),peerFilters,s.query),peerItems=supplierPeriodItems(peers,periods),items=supplierPeriodItems(rows,periods),peerNode=scenarioSeries(peers),peerTotal=sumPeriods(peerNode.months,periods),shownTotal=peerTotal===null?null:peerTotal*sign;
  const ranked=peerItems.filter(g=>Number.isFinite(g.total)&&g.total*sign>0).sort((a,b)=>b.total*sign-a.total*sign||a.label.localeCompare(b.label,"pt-BR")),top=ranked.slice(0,10),topTotal=top.reduce((n,g)=>n+g.total,0),share=shownTotal>0?topTotal*sign/shownTotal*100:null;
  const analyzed=aggregate(peers,"supplier",periods).filter(g=>peerItems.some(item=>item.id===g.id)||g.months.has(s.b)),alerts=analyzed.filter(g=>supplierBehavior(g,s.b,cfg).attention),selected=new Set(selectionIds(s.filters.supplier)),range=periods.length?this._pl(periods[0])+" a "+this._pl(periods.at(-1)):"Intervalo sem meses",shown=v=>money(v,false),percent=v=>money(v,false,true);
  const card=(label,value,note)=>'<article class="card"><span>'+esc(label)+'</span><b>'+esc(value)+'</b><small>'+esc(note)+'</small></article>';
  const cards='<section class="supplier-summary" aria-label="Resumo de fornecedores do período">'+card("Gasto no período",this._fmt(peerTotal),range+" · líquido de créditos")+card("Fornecedores com movimento",String(peerItems.length),"No intervalo selecionado")+card("Concentração no Top 10",percent(share),"R$ "+this._fmt(topTotal)+" em "+top.length+" fornecedores")+'<button class="card" data-supplier-attention aria-pressed="'+(s.supplierSignal==="attention")+'"><span>Pontos de atenção · '+esc(this._pl(s.b))+'</span><b>'+alerts.length+' fornecedores</b><small>Clique para investigar na matriz</small></button></section>';
  const topRows=top.map((g,i)=>'<button type="button" class="supplier-rank-row" data-supplier-pick="'+esc(g.id)+'" aria-pressed="'+selected.has(g.id)+'" title="'+esc(g.label+": R$ "+this._fmt(g.total))+'"><span class="supplier-number">'+String(i+1).padStart(2,"0")+'</span><span class="supplier-name">'+esc(g.label)+'</span><span class="supplier-track" aria-hidden="true"><i style="width:'+(g.total/top[0].total*100)+'%"></i></span><strong>'+esc(abbreviatedMoney(g.total*sign))+'<small>'+esc(percent(shownTotal>0?g.total*sign/shownTotal*100:null))+'</small></strong></button>').join("");
  const supplierFilter=selected.size?'<button data-supplier-clear>Limpar seleção de fornecedor ('+selected.size+')</button>':'<span class="note">Clique em um fornecedor para detalhar produtos, histórico e matriz.</span>';
  const contextLabels=this._filters().filter(f=>f.field!=="supplier").map(f=>this._contextLabel(f));
  const topPanel='<section class="panel"><div class="supplier-heading"><div><h2>Top 10 fornecedores</h2><p class="note supplier-period-note">Gasto acumulado · '+esc(range)+'</p></div><span class="muted">Total do período</span></div><div class="supplier-top">'+(topRows||'<p class="note">Sem gasto positivo de fornecedores neste intervalo.</p>')+'</div><p class="note">Participação sobre o gasto líquido do contexto. Demais fornecedores: R$ '+this._fmt(peerTotal===null?null:peerTotal-topTotal)+'.</p><div class="supplier-context">'+supplierFilter+'</div></section>';
  const productScope=selected.size===1?items.find(g=>selected.has(g.id))?.label||"Fornecedor selecionado":selected.size?selected.size+" fornecedores selecionados":"Todos os fornecedores do contexto";
  let productBody;
  if(!m.aliases.product)productBody='<p class="notice">Inclua a dimensão Produto no feed de dimensões do SAC e configure o campo Produto no painel de estilo. Os demais blocos continuam disponíveis.</p>';
  else if(this._needs("product"))productBody=this._notice("product");
  else{
   const products=aggregate(rows.filter(r=>recordRole(r)==="actual"),"product",periods).filter(g=>g.total!==null&&g.total*sign>0).sort((a,b)=>b.total*sign-a.total*sign||a.label.localeCompare(b.label,"pt-BR")),shownProducts=products.slice(0,10),rest=products.slice(10),other=rest.reduce((n,g)=>n+g.total,0);if(rest.length)shownProducts.push({id:null,label:"Outros produtos e serviços",total:other});
   const maximum=Math.max(1,...shownProducts.map(g=>g.total*sign)),contextTotal=sumPeriods(scenarioSeries(rows).months,periods),largest=products[0];
   productBody=shownProducts.map(g=>'<div class="supplier-product"><span>'+esc(g.label)+'</span><b>'+esc(abbreviatedMoney(g.total*sign))+'</b><span class="supplier-track" aria-hidden="true"><i style="width:'+(g.total*sign/maximum*100)+'%"></i></span></div>').join("")||'<p class="note">Sem gasto positivo por Produto neste intervalo.</p>';
   if(largest)productBody+='<div class="supplier-note"><b>'+esc(largest.label)+'</b> concentra '+esc(percent(contextTotal*sign>0?largest.total/contextTotal*100:null))+' do gasto do recorte selecionado.</div>';
  }
  const productPanel='<section class="panel"><h2>Top 10 produtos e serviços</h2><p class="note">'+esc(productScope)+" · "+esc(range)+'</p>'+productBody+'<p class="note">Agrupamento pela dimensão Produto do SAC. Valores líquidos; créditos podem reduzir o total.</p></section>';
  let detail="";
  if(selected.size===1){const g=aggregate(rows,"supplier",periods).find(item=>selected.has(item.id));if(g){const b=supplierBehavior(g,s.b,cfg),historyPeriods=monthRange(monthShift(s.b,-6),s.b);detail='<section class="panel supplier-detail"><div class="supplier-heading"><div><h2>'+esc(g.label)+'</h2><p class="note">'+esc(g.id)+" · "+esc(this._pl(s.b))+'</p></div>'+this._supplierBadge(b)+'</div><div class="supplier-detail-grid"><div><div class="supplier-detail-metrics"><div><span>Mês de análise</span><b>'+esc(shown(b.current))+'</b></div><div><span>Padrão mensal · mediana</span><b>'+esc(shown(b.baseline))+'</b></div><div><span>Desvio contra o padrão</span><b>'+esc(percent(b.deviationPct))+'</b></div></div><p class="note">'+esc(b.baseline!==null?"Faixa: R$ "+shown(b.lower)+" a R$ "+shown(b.upper)+". "+b.months+" meses positivos na janela.":b.label+". Percentual contra a base não é calculado.")+'</p></div><div>'+this._supplierSpark(g,historyPeriods)+'<div class="supplier-axis">'+historyPeriods.map(p=>'<span>'+esc(this._pl(p))+'</span>').join("")+'</div></div></div></section>';}}
  const monthlyCfg={...cfg,compareMode:"months"},monthlyDelta=comparisonFor(scenarioSeries(rows),s,monthlyCfg).delta,materiality=applyMateriality(items,s,monthlyCfg),rankings=rankVariation(materiality.visible,monthlyDelta,s,monthlyCfg),ranking=this._rankingPanels(rankings);
  const visible=items.filter(g=>{const b=supplierBehavior(g,s.b,cfg);return !s.supplierSignal||(s.supplierSignal==="attention"?b.attention:b.code===s.supplierSignal);});
  const localTotal={...scenarioSeries(rows),records:rows},table=this._table(visible,periods,localTotal),signals=[{id:"attention",label:"Pontos de atenção"},...Object.entries(SUPPLIER_SIGNALS).map(([id,label])=>({id,label}))];
  const method='<details class="supplier-method"><summary>Como funciona o sinal de comportamento · limites editáveis</summary><p>Base: mediana dos meses com gasto positivo nos 6 meses anteriores ao mês de análise, exigindo ao menos 3 meses. A faixa usa o maior entre '+esc(String(cfg.supplierTolerancePercent))+'% da mediana, 2 × MAD e R$ '+esc(shown(cfg.supplierMinValue))+'. MAD é a mediana das distâncias até a mediana. O histórico anterior a “Exibir a partir de” é usado quando recebido do SAC. Alterar o intervalo do ranking não reduz essa janela.</p><p>Novo: primeiro movimento positivo no histórico disponível. Reativado: movimento positivo anterior à janela, seguido de 6 meses sem gasto positivo. Sem base percentual para ambos. Alta/queda recorrente exige 3 meses consecutivos positivos, variações de ao menos 5% em cada etapa, 15% acumulados e R$ 5 mil. Tendência e desvio são sinais separados.</p><p>Abaixo do padrão indica redução, não confirma saving. Créditos/estornos, meses sem registro e base insuficiente têm identificação própria. Trata-se de uma regra de triagem; preço, quantidade e escopo precisam de análise adicional.</p><div class="controls"><label>Tolerância mínima (%)<input type="number" min="0" step="1" data-control="supplierTolerancePercent" value="'+esc(cfg.supplierTolerancePercent)+'"></label><label>Materialidade do padrão (R$)<input type="number" min="0" step="1000" data-control="supplierMinValue" value="'+esc(cfg.supplierMinValue)+'"></label></div></details>';
  const notices=[this._needs("supplier")?this._notice("supplier"):"",this._needs("account")?this._notice("account"):""].join("");
  return'<style>'+css+'</style><div class="app" role="region" aria-label="Análise de fornecedores G&A" tabindex="0"><div class="head"><div><h1>'+esc(this.widgetTitle)+' · Fornecedores</h1><div class="muted">'+esc(m.cfg.currencyLabel)+' · reais · '+esc(m.sourceLabel)+' · '+esc(m.scenario||"")+' · v1.0.20</div></div><button data-action="csv">Exportar tabela CSV</button></div><nav class="tabs" aria-label="Visões de análise">'+NAV.map(k=>'<button data-page="'+k+'" aria-pressed="'+(s.page===k)+'">'+esc(F[k])+'</button>').join("")+'</nav><div class="controls supplier-filters">'+controls+(m.aliases.product?this._comboControl("product"):"")+'</div><div class="controls">'+this._select("Exibir a partir de","from",m.periods,s.from)+this._select("Exibir até","to",m.periods,s.to)+this._select("Mês de referência","a",m.periods,s.a)+this._select("Mês de análise","b",m.periods,s.b)+'<label>Buscar nos dados e histórico<input type="search" data-control="query" aria-label="Buscar nos dados e histórico" value="'+esc(s.query)+'" placeholder="Nome, produto ou código"></label><button data-action="clear">Limpar filtros</button></div>'+notices+cards+'<p class="note">'+esc(cfg.supplierExcludedGroups.length?'Grupos excluídos somente nesta aba: '+cfg.supplierExcludedGroups.join('; ')+'. A regra vale com ou sem fornecedor.':'Nenhum grupo excluído nesta aba.')+' Resumo e Top 10 consideram o contexto antes da seleção de fornecedor'+(contextLabels.length?" · "+esc(contextLabels.join(" · ")):"")+'; produtos, histórico, rankings e matriz acompanham a seleção.</p>'+this._supplierClosingView(rows)+'<div class="supplier-grid">'+topPanel+productPanel+'</div>'+detail+'<div class="bread"><button data-action="home">Visão completa</button>'+this._filters().map(f=>'<span class="context-selection">'+esc(this._contextLabel(f))+'</span>').join("")+'</div><div class="supplier-rankings"><p class="note">Comparação mensal · '+esc(this._pl(s.b))+" × "+esc(this._pl(s.a))+'. Movimentos sem base entram pelo valor integral. Os quadros abaixo mantêm a rolagem das demais visões.</p>'+this._materialityControls()+(this._materialityNote(materiality)?'<p class="note">'+esc(this._materialityNote(materiality))+'</p>':"")+ranking+'</div><div class="wraphead"><div><h2>Matriz mensal · Fornecedor</h2><span class="muted">'+visible.length+' itens · comportamento de '+esc(this._pl(s.b))+' · clique no cabeçalho para ordenar</span></div><div class="supplier-matrix-tools">'+this._select("Sinal de comportamento","supplierSignal",signals,s.supplierSignal,"Todos os sinais")+this._select("Quebrar por","next",m.available.filter(k=>k!=="supplier").map(k=>({id:k,label:F[k]})),s.next,"Sem quebra")+'<button data-action="details">Ver registros do contexto</button></div></div><section class="panel matrix supplier-matrix">'+table+'</section><p class="note">Valores em reais. O total do contexto inclui todos os fornecedores selecionados, mesmo quando o filtro de sinal oculta linhas. Sinais são calculados por fornecedor, sem classificar os produtos ou o total. Lacunas não viram zero. “Produto” ausente não é inferido por Conta ou Item Texto. A exportação CSV acompanha a ordem visível e os sinais.</p>'+method+(s.details?this._details():"")+'</div>';
 }

 _table(list,periods,totalNode){
  const s=this._s,cfg=this._analysisCfg(),columns=tableColumns(periods,s,cfg,p=>this._pl(p)),totalDelta=comparisonFor(totalNode,s,cfg).delta;this._matrixRows=[];
  if(s.tableSort&&!columns.some(column=>column.key===s.tableSort.key))s.tableSort=null;
  this._matrixInput={items:list,periods,totalNode,actionStart:this._actions.length};
  const ordered=sortTableItems(list,periods,s,cfg,totalDelta);
  const heading=column=>{
   const active=s.tableSort?.key===column.key,direction=active?s.tableSort.direction:null,next=direction==="asc"?"desc":"asc",label="Ordenar "+column.label+" "+(next==="asc"?"do menor para o maior":"do maior para o menor");
   return'<th scope="col" aria-sort="'+(active?(direction==="asc"?"ascending":"descending"):"none")+'"><button type="button" class="column-sort" data-sort-column="'+esc(column.key)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"><span>'+esc(column.label)+'</span><span class="sort-indicator" aria-hidden="true">'+(active?(direction==="asc"?"▲":"▼"):"↕")+'</span></button></th>';
  };
  const cells=g=>{
   const {values,metrics}=tableValues(g,periods,s,cfg,totalDelta);
   return values.map((value,i)=>{
    const col=columns[i];
     if(col.kind==="text"){
      if(col.key==="supplierSignal"&&g.dimension==="supplier")return'<td title="Sinal do mês de análise contra o histórico do próprio fornecedor">'+this._supplierBadge(supplierBehavior(g,s.b,cfg))+'</td>';
      return'<td class="supplier-trend-cell"><span class="supplier-trend '+(value==="Alta recorrente"?"up":value==="Queda recorrente"?"down":"")+'">'+esc(value??"-")+'</span></td>';
     }
     const delta=col.key==="ytdDelta"?metrics.ytdComparison.delta:metrics.comparison.delta;
    const cl=col.key==="base"?"a":col.key==="analysis"?"b":["delta","pct","ytdDelta"].includes(col.key)?this._good(delta):"";
    const detail=col.key==="ytdActual"?ytdNote(metrics.ytdActual):col.key==="ytdBudget"?ytdNote(metrics.ytdBudget):col.key==="share"?variationShare(metrics.comparison.delta,totalDelta).status:col.key==="pct"&&metrics.comparison.pct===null&&(metrics.comparison.newMovement||metrics.comparison.a===0)?"Sem base":"";
    const noData=col.key==="base"&&metrics.comparison.inferredBase?"Sem movimento na base; impacto calculado pelo valor integral":value===null?"Sem registro":detail;
    return'<td class="'+cl+'"'+(noData?' title="'+esc(noData)+'"':"")+'>'+(col.kind==="count"?(value===null?"—":String(value)):col.kind==="share"?this._shareFmt({value}):this._fmt(value,col.kind==="percent"))+(detail?' <small class="muted">'+esc(detail)+'</small>':"")+'</td>';
   }).join("");
  };
  const render=(g,k,parents=[],child=false)=>{
   const id=this._action([...parents,{field:k,id:g.id,label:g.label}],s.next,g.label),open=s.expanded.has(JSON.stringify([k,g.id])),comparison=comparisonFor(g,s,cfg),movement=movementLabel(comparison,cfg);
   this._matrixRows.push({...g,label:(child?"  ":"")+g.label});
   return'<tr class="'+(child?"child":"")+'"><td><div class="rowname">'+(!child&&s.next?'<button class="small" data-expand="'+id+'" aria-expanded="'+open+'" aria-label="'+esc((open?"Recolher ":"Abrir ")+g.label)+'">'+(open?"−":"+")+'</button>':"")+'<span class="row-label"><button class="name" aria-label="'+esc("Explorar "+g.label)+'" data-explore="'+id+'">'+esc(g.label)+'</button>'+(movement?'<small class="comparison-badge">'+esc(movement)+'</small>':"")+'</span><button class="small" data-detail="'+id+'" aria-label="'+esc("Ver registros de "+g.label)+'">⋯</button></div></td>'+cells(g)+'</tr>';
  };
  let body="";for(const g of ordered.slice(0,s.limit)){body+=render(g,s.dimension);if(s.next&&s.expanded.has(JSON.stringify([s.dimension,g.id]))){const childScope=applyMateriality(aggregate(g.records,s.next,periods),s,cfg),children=s.tableSort?sortTableItems(childScope.visible,periods,s,cfg,totalDelta):childScope.visible.sort((a,b)=>Math.abs(b.total)-Math.abs(a.total));if(childScope.hiddenCount)body+='<tr><td colspan="'+(columns.length+1)+'" class="note">'+esc(g.label+": "+this._materialityNote(childScope))+'</td></tr>';if(!children.length&&g.records.some(r=>r[s.next].all))body+='<tr><td colspan="'+(columns.length+1)+'">'+this._notice(s.next,true)+'</td></tr>';for(const child of children.slice(0,100))body+=render(child,s.next,[{field:s.dimension,id:g.id,label:g.label}],true);if(children.length>100)body+='<tr><td colspan="'+(columns.length+1)+'">Entre no item principal para visualizar os demais '+(children.length-100)+' itens.</td></tr>';}}
  if(!list.length)body='<tr><td colspan="'+(columns.length+1)+'">'+(this._current.length?'Sem itens visíveis: verifique materialidade ou detalhamento da dimensão.':'Sem registros para os filtros selecionados.')+'</td></tr>';
  if(list.length>s.limit)body+='<tr><td colspan="'+(columns.length+1)+'"><button data-action="more">Mostrar mais 100 itens</button> · '+s.limit+' de '+list.length+'</td></tr>';
  return'<table><thead><tr><th>'+esc(F[s.dimension])+'</th>'+columns.map(heading).join("")+'</tr></thead><tbody>'+body+'<tr class="total"><td>Total do contexto</td>'+cells(totalNode)+'</tr></tbody></table>';
 }


 _comboResults(field){const items=choices(this._s.page==="supplier"&&this._s.dimension==="supplier"?this._scopeRecords().filter(r=>recordRole(r)==="actual"):this._scopeRecords(),field,this._filters(),this._s.path,this._s.query),q=norm(this._combo?.field===field?this._combo.query:"");return items.filter(x=>!q||norm(x.label).includes(q)||norm(x.id).includes(q));}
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
  target?.focus?.();
 }
 _closeCombo(restoreFocus=true){
  const field=this._combo?.field;if(!field)return;this._combo=null;
  this._root.querySelector('[data-combo-panel="'+field+'"]')?.remove?.();
  const trigger=this._root.querySelector("#filter-trigger-"+field);trigger?.setAttribute?.("aria-expanded","false");trigger?.removeAttribute?.("aria-controls");if(restoreFocus)trigger?.focus?.();
 }
 _comboClick(e){
  const toggle=e.target.closest?.("[data-combo-toggle]");
  if(toggle){const field=toggle.dataset.comboToggle;if(!COORDS.includes(field))return true;if(this._combo?.field===field)this._closeCombo();else{this._combo={field,query:""};this._render();this._focusCombo();}return true;}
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
   const rows=entries.map(entry=>{
    const g=entry.item,id=this._action([{field:this._s.dimension,id:g.id,label:g.label}],this._s.next,g.label),word=direction==="increase"?"Aumento":"Redução",share=this._shareFmt(entry.share),comparison=comparisonFor(g,this._s,this._analysisCfg()),movement=movementLabel(comparison,this._model.cfg);
    const note=(entry.share.status?share+" · "+entry.share.status:share+" da variação total")+(movement?" · "+movement:"")+(comparison.newMovement?" · impacto integral":"");
    return'<button data-explore="'+id+'" aria-label="'+esc("Explorar "+g.label+". "+word+": "+this._fmt(entry.delta)+". "+note)+'"><span>'+esc(g.label)+'</span><b class="'+direction+'">'+esc(this._fmt(entry.delta))+'</b><small class="rank-kind '+direction+'">'+esc(word+" · "+note)+'</small><div class="bar" aria-hidden="true"><i class="'+direction+'" style="width:'+(rankings.maximum?Math.abs(entry.delta)/rankings.maximum*100:0)+'%"></i></div></button>';
   }).join("");
   return'<section class="panel"><h2>'+esc(label)+'</h2><div class="rank">'+(rows||'<p class="muted">Sem movimentos comparáveis neste bloco.</p>')+'</div>'+(rankings.status?'<p class="note">'+esc(rankings.status)+'</p>':"")+'</section>';
  };
  return'<div class="ranking-panels">'+block(rankings.increases,"Maiores aumentos de despesa","increase")+block(rankings.reductions,"Maiores reduções de despesa","reduction")+'</div>';
 }

 _bridge(model){
  this._bridgeItems=[];this._bridgeSelected=null;this._bridgeSnapshot=model.available?model:null;
  if(!model.available)return'<section class="panel bridge-panel"><h2>Ponte de variação</h2><p class="note">Sem base e análise comparáveis para construir a ponte.</p></section>';
  for(const segment of model.segments){
   const word=segment.direction==="increase"?"Aumento":segment.direction==="reduction"?"Redução":segment.direction==="total"?"Total":"Sem variação";
   const note=segment.kind==="base"||segment.kind==="final"?segment.share.status:this._shareFmt(segment.share)+" da variação total"+(segment.share.status?" · "+segment.share.status:"");
   const movement=segment.item?movementLabel(comparisonFor(segment.item,this._s,this._model.cfg),this._model.cfg):"";
   const detail=segment.label+" · "+word+": "+this._fmt(segment.value)+" · "+note+(movement?" · "+movement:"");
   const action=segment.kind==="driver"?this._action([{field:this._s.dimension,id:segment.item.id,label:segment.item.label}],this._s.next,segment.label):null;
   this._bridgeItems.push({detail,action,label:segment.label,word});
  }
  const warning=!model.closed?'<p class="note bridge-warning" role="status">Ponte não conciliada · Diferença: '+esc(this._fmt(model.difference))+' (final − fechamento calculado).'+(model.difference!==0&&Math.abs(model.difference)<0.005?' Resíduo inferior a um centavo.':"")+'</p>':"";
  const incomplete=model.incompleteCount?'<p class="note">'+model.incompleteCount+' itens sem dados suficientes ficaram fora dos drivers e de Outros.</p>':"";
  const newMovements=model.newMovementCount?'<p class="note" role="status">'+model.newMovementCount+' itens sem movimento na base entram pelo valor integral. Percentual contra a base não é calculado.</p>':"";
  const zero=model.comparison.delta===0?'<p class="note">Variação total nula</p>':"";
  return'<section class="panel bridge-panel"><h2>Ponte de variação</h2><p class="note">'+esc(F[this._s.dimension])+' · '+esc(activeMode(this._model.cfg)==="budget"?"Orçado → Realizado · "+this._pl(this._s.b):this._pl(this._s.a)+" → "+this._pl(this._s.b))+'</p><div class="bridge-canvas">'+this._bridgeMarkup(model)+'</div><div class="bridge-detail"><span class="note bridge-detail-text" role="status" aria-live="polite">Toque em uma barra para ver os detalhes; use “Explorar item” para abrir o item. Mouse e teclado abrem os drivers diretamente.</span><button class="bridge-explore" data-explore="" aria-label="Explorar item selecionado na ponte" hidden>Explorar item</button></div>'+warning+incomplete+newMovements+zero+'<p class="note">Outros soma os itens comparáveis restantes, inclusive os ocultos por materialidade. Espessura mínima apenas visual; as posições usam os valores brutos. Aumento, redução e total são identificados por cor e rótulo.</p></section>';
 }
 _bridgeMarkup(model){
  const sign=bool(this._model.cfg.invertSign)?-1:1,g=bridgeLayout(this._plotWidth(".bridge-canvas"),model.segments.length);
  const levels=[0,...model.segments.flatMap(segment=>[segment.start*sign,segment.end*sign])],rawLo=Math.min(...levels),rawHi=Math.max(...levels),padding=(rawHi-rawLo||1)*0.08,lo=rawLo-padding,hi=rawHi+padding,span=hi-lo;
  const colors={increase:"#ae3b30",reduction:"#17804e",neutral:"#75877d",total:"#315f7a"};
  const required=Math.max(...model.segments.map(segment=>this._fmt(segment.value).length*6.2+18));
  if(g.compact||g.step<required){
   const percent=value=>(value-lo)/span*100,zero=percent(0);
   const rows=model.segments.map((segment,i)=>{
    const item=this._bridgeItems[i],start=segment.start*sign,end=segment.end*sign,length=Math.abs(end-start)/span*100,minWidth=Math.min(1,200/g.width),width=Math.max(minWidth,length),left=Math.max(0,Math.min(100-width,Math.min(percent(start),percent(end))));
    return'<button type="button" class="bridge-row bridge-bar" data-bridge="'+i+'" data-start="'+segment.start+'" data-end="'+segment.end+'" aria-pressed="'+(this._bridgeSelected===i)+'" aria-label="'+esc(item.detail+(item.action!==null?". Explorar item.":". Mostrar detalhes."))+'"><span class="bridge-row-name">'+esc(segment.label)+'<small class="'+segment.direction+'">'+esc(item.word)+'</small></span><strong class="bridge-row-value">'+esc(this._fmt(segment.value))+'</strong><span class="bridge-track" aria-hidden="true"><span class="bridge-zero" style="left:'+zero+'%"></span><i style="left:'+left+'%;width:'+width+'%;background:'+colors[segment.direction]+'"></i></span></button>';
   }).join("");
   return'<div class="bridge-compact" role="group" data-bridge-layout="compact" aria-label="Ponte de variação em leitura horizontal"><div class="bridge-compact-scale" aria-hidden="true"><span>'+esc(this._fmt(lo/sign))+'</span><span>'+esc(this._fmt(hi/sign))+'</span></div>'+rows+'</div>';
  }
  const x=i=>g.left+i*g.step+(g.step-g.barWidth)/2,y=value=>g.bottom-(value-lo)/span*(g.bottom-g.top);
  const ticks=Array.from({length:4},(_,i)=>lo+span*i/3);
  const axis=ticks.map(value=>'<line x1="'+g.left+'" x2="'+(g.width-g.right)+'" y1="'+y(value)+'" y2="'+y(value)+'" stroke="#e0e8e2"/><text x="'+(g.left-9)+'" y="'+(y(value)+4)+'" text-anchor="end" font-size="10" fill="#596f60">'+esc(abbreviatedMoney(value))+'</text>').join("")+'<line x1="'+g.left+'" x2="'+(g.width-g.right)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#455e4e" stroke-width="1.5"/>';
  let connectors="";
  for(let i=0;i<model.segments.length-1;i++){const level=model.segments[i].end*sign;connectors+='<line x1="'+(x(i)+g.barWidth)+'" x2="'+x(i+1)+'" y1="'+y(level)+'" y2="'+y(level)+'" stroke="#87988d" stroke-dasharray="3 3"/>';}
  if(!model.closed&&model.segments.length>1){const end=model.segments.length-1;connectors+='<line x1="'+(x(end)-8)+'" x2="'+(x(end)-8)+'" y1="'+y(model.segments[end-1].end*sign)+'" y2="'+y((model.comparison.effectiveB??model.comparison.b)*sign)+'" stroke="#805119" stroke-width="2" stroke-dasharray="3 3"/>';}
  const bars=model.segments.map((segment,i)=>{
   const start=segment.start*sign,end=segment.end*sign,height=Math.max(3,Math.abs(y(start)-y(end))),top=(y(start)+y(end))/2-height/2,item=this._bridgeItems[i],center=x(i)+g.barWidth/2;
   const line1=segment.label.slice(0,17),line2=segment.label.length>17?segment.label.slice(17,33)+(segment.label.length>33?"…":""):"";
   return'<g class="bridge-bar" data-bridge="'+i+'" tabindex="0" role="button" aria-pressed="'+(this._bridgeSelected===i)+'" aria-label="'+esc(item.detail+(item.action!==null?". Explorar item.":". Mostrar detalhes."))+'" data-start="'+segment.start+'" data-end="'+segment.end+'"><rect x="'+(x(i)-8)+'" y="'+((y(start)+y(end))/2-Math.max(24,height)/2)+'" width="'+(g.barWidth+16)+'" height="'+Math.max(24,height)+'" fill="transparent"/><rect class="bridge-value-bar" x="'+x(i)+'" y="'+top+'" width="'+g.barWidth+'" height="'+height+'" fill="'+colors[segment.direction]+'"/><text x="'+center+'" y="'+Math.max(16,top-8)+'" text-anchor="middle" font-size="11" fill="#19382c">'+esc(this._fmt(segment.value))+'</text><text x="'+center+'" y="'+(g.height-46)+'" text-anchor="middle" font-size="10" fill="#19382c">'+esc(line1)+(line2?'<tspan x="'+center+'" dy="12">'+esc(line2)+'</tspan>':"")+'</text><text x="'+center+'" y="'+(g.height-13)+'" text-anchor="middle" font-size="10" fill="'+colors[segment.direction]+'">'+esc(item.word)+'</text></g>';
  }).join("");
  return'<svg class="bridge-svg" width="'+g.width+'" height="'+g.height+'" viewBox="0 0 '+g.width+' '+g.height+'" data-bridge-layout="waterfall" role="group" aria-label="Ponte de variação por '+esc(F[this._s.dimension])+'">'+axis+connectors+bars+'</svg>';
 }
 _showBridgeDetail(index){
  const item=this._bridgeItems?.[index];if(!item)return;this._bridgeSelected=index;
  const text=this._root.querySelector(".bridge-detail-text"),button=this._root.querySelector(".bridge-explore");
  if(text)text.textContent=item.detail;
  if(button){button.hidden=item.action===null;button.dataset.explore=item.action===null?"":String(item.action);button.setAttribute("aria-label","Explorar "+item.label);}
  this._root.querySelectorAll?.("[data-bridge]").forEach(el=>el.setAttribute("aria-pressed",Number(el.dataset.bridge)===index?"true":"false"));
 }


 _chart(periods,node){
  const s=this._s,cfg=this._model.cfg,data=evolutionData(this._current||[],node,s.dimension,periods,s,cfg,s.chartView||"monthly"),sign=bool(cfg.invertSign)?-1:1;
  this._chartDetails=[];this._chartSelected=null;this._chartSnapshot=null;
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

  this._chartSnapshot={data,sign,barData,values,rawLines};
  return tabs+legend+'<div class="evolution-canvas">'+this._evolutionSvg(this._chartSnapshot)+'</div>'+detail+'<p class="note">'+esc(note)+'</p>';
 }
 _evolutionSvg(snapshot){
  const {data,sign,barData,values,rawLines}=snapshot,s=this._s,cfg=this._model.cfg;
  const palette=["#315f7a","#956424","#5a7d43","#805d89","#267f83","#9a563f","#626ca1"],otherColor="#78857c",currentColor="#376f50";
  const g=chartLayout(this._plotWidth(".evolution-canvas"),data.periods.length),labels=new Set(g.labels),{width,height,left,right,step,barWidth}=g;
  const transformed=values.filter(Number.isFinite).map(value=>value*sign),rawLo=Math.min(0,...transformed),rawHi=Math.max(0,...transformed),padding=(rawHi-rawLo||1)*0.06,lo=rawLo<0?rawLo-padding:0,hi=rawHi>0?rawHi+padding:rawLo<0?0:1,span=hi-lo||1;
  const x=i=>left+(i+0.5)*step,y=value=>g.bottom-(value-lo)/span*(g.bottom-g.top),ticks=Array.from({length:g.tickCount},(_,i)=>lo+span*i/(g.tickCount-1));
  const axis=ticks.map(value=>'<g data-axis-tick="true"><line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(value)+'" y2="'+y(value)+'" stroke="#e0e8e2"/><text x="'+(left-9)+'" y="'+(y(value)+4)+'" text-anchor="end" font-size="11" fill="#596f60">'+esc(abbreviatedMoney(value))+'</text></g>').join("")+'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#405d4b" stroke-width="1.5"/>';
  const line=entry=>{
   const segments=[];let points=[];
   entry.values.forEach((value,i)=>{if(!Number.isFinite(value)){if(points.length)segments.push(points);points=[];}else points.push(x(i)+","+y(value*sign));});if(points.length)segments.push(points);
   return segments.filter(points=>points.length>1).map(points=>'<polyline pointer-events="none" fill="none" stroke="'+entry.color+'" stroke-width="2.5" '+(entry.dash?'stroke-dasharray="'+entry.dash+'" ':"")+'points="'+points.join(" ")+'"/>').join("");
  };
  const bars=data.periods.map((period,i)=>{
   let content="",hasData=false;
   const reference=data.view==="monthly"&&activeMode(cfg)==="months"&&period===s.a,analysis=data.view==="monthly"&&period===s.b;
   if(data.view==="monthly"){
    const value=barData[i];if(Number.isFinite(value)){hasData=true;const a=y(0),b=y(value*sign);content+='<rect class="monthly-bar" data-value="'+value+'" x="'+(x(i)-barWidth/2)+'" y="'+Math.min(a,b)+'" width="'+barWidth+'" height="'+Math.max(2,Math.abs(a-b))+'" fill="'+currentColor+'"'+(analysis||reference?' stroke="'+(analysis?"#315f9b":"#946114")+'" stroke-width="2"':"")+'/>';}
    if(reference||analysis){const label=step<60?(reference&&analysis?"R+A":reference?"R":"A"):(reference&&analysis?"Ref. + análise":reference?"Referência":"Análise");content+='<text x="'+x(i)+'" y="18" text-anchor="middle" font-size="10" fill="'+(analysis?"#315f9b":"#946114")+'">'+label+'</text>';}
   }else if(data.view==="dimension"){
    const month=data.months[i];hasData=month.total!==null;let positive=0,negative=0;
    for(let j=0;j<month.parts.length;j++){const part=month.parts[j];if(part.value===null)continue;const value=part.value*sign,start=value>=0?positive:negative,end=start+value;value>=0?positive=end:negative=end;
     if(value===0)continue;const a=y(start),b=y(end),partHeight=Math.abs(a-b),color=part.id===null?otherColor:palette[j%palette.length];
     content+='<rect data-stack-part="'+part.index+'" data-value="'+part.value+'" x="'+(x(i)-barWidth/2)+'" y="'+Math.min(a,b)+'" width="'+barWidth+'" height="'+partHeight+'" fill="'+color+'"/>'+(partHeight>=16&&barWidth>=13?'<text x="'+x(i)+'" y="'+((a+b)/2+4)+'" text-anchor="middle" font-size="10" fill="#fff">'+part.index+'</text>':"");
    }
    if(hasData&&month.parts.every(part=>part.value===null||part.value===0))content+='<line x1="'+(x(i)-barWidth/2)+'" x2="'+(x(i)+barWidth/2)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="'+currentColor+'" stroke-width="3"/>';
   }
   for(const entry of rawLines){const value=entry.values[i];if(Number.isFinite(value)){hasData=true;content+='<circle cx="'+x(i)+'" cy="'+y(value*sign)+'" r="'+(step<20?2.5:4)+'" fill="'+entry.color+'" stroke="#fff" stroke-width="1"/>';}}
   const axisLabel=labels.has(i)?'<text x="'+x(i)+'" y="'+(height-16)+'" text-anchor="middle" font-size="11" fill="#596f60">'+esc(this._pl(period))+'</text>':"";
   if(!hasData)return axisLabel;
   return'<g class="chart-point" data-chart-point="'+i+'" role="button" tabindex="0" aria-pressed="'+(this._chartSelected===i)+'" aria-label="'+esc(this._chartDetails[i]+". Mostrar ou fechar detalhes.")+'"><rect class="chart-hit" x="'+(x(i)-step/2+1)+'" y="'+(g.top-4)+'" width="'+Math.max(1,step-2)+'" height="'+(g.bottom-g.top+8)+'" fill="transparent"/>'+content+'</g>'+axisLabel;
  }).join("");
  return'<svg class="evolution-svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="'+esc(title(s))+'">'+axis+bars+rawLines.map(line).join("")+'</svg>';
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
   if(["supplierTolerancePercent","supplierMinValue"].includes(k)){try{const value=thresholdValue(el.value);this._s[k]=value;el.setCustomValidity?.("");}catch(error){el.setCustomValidity?.(error.message);el.reportValidity?.();return;}this._render();return;}if(k==="sort")this._s.tableSort=null;
  if(["materialityMinValue","materialityMinPercent"].includes(k)){try{thresholdValue(el.value);el.setCustomValidity?.("");}catch(error){el.setCustomValidity?.(error.message);el.reportValidity?.();return;}}const s=this._s;if(k.startsWith("filter:"))changeFilter(s,k.slice(7),el.value===""?null:JSON.parse(el.value));else{s[k]=el.value;if(k==="dimension"){s.focus=s.dimension;s.expanded.clear();s.details=false;s.limit=100;}if(k==="next")s.expanded.clear();}if(k==="from"&&s.from>s.to)s.to=s.from;if(k==="to"&&s.to<s.from)s.from=s.to;s.offset=0;this._render();if(["dimension","next"].includes(k)&&s[k]&&this._needs(s[k]))this._load(s[k]);}

 _sortMatrix(key){
  const input=this._matrixInput;if(!input)return;
  const columns=tableColumns(input.periods,this._s,this._analysisCfg());
  if(!columns.some(column=>column.key===key&&["money","percent","share","count","text"].includes(column.kind)))return;
  const previous=this._s.tableSort;this._s.tableSort={key,direction:previous?.key===key&&previous.direction==="asc"?"desc":"asc"};
  const matrix=this._root.querySelector(".matrix");
  if(!matrix){this._render();return;}
  const left=matrix.scrollLeft,top=matrix.scrollTop;
  this._actions.length=input.actionStart;
  matrix.innerHTML=this._table(input.items,input.periods,input.totalNode);
  matrix.scrollLeft=left;matrix.scrollTop=top;
  const button=[...matrix.querySelectorAll("[data-sort-column]")].find(element=>element.dataset.sortColumn===key);
  button?.focus?.({preventScroll:true});
 }

 _click(e){
  const mode=e.target.closest?.("[data-exec-mode]"),closingCsv=e.target.closest?.("[data-closing-csv]"),closingOpen=e.target.closest?.("[data-exec-open-closing]");
  if(mode&&["budget","months"].includes(mode.dataset.execMode)){this._s.executiveCompareMode=mode.dataset.execMode;this._render();return;}
  if(closingCsv){this._exportClosing();return;}
  if(closingOpen){switchPage(this._s,"supplier");this._render();this._root.querySelector(".supplier-closing")?.scrollIntoView?.({block:"start"});return;}
  const exec=e.target.closest?.("[data-exec-drill]"),openSuppliers=e.target.closest?.("[data-exec-open-suppliers]");
  if(exec){const action=this._executiveActions?.[Number(exec.dataset.execDrill)];if(!action)return;const savedFilters={...this._s.filters},page=["supplier","product"].includes(action.field)?"supplier":action.field==="executiveClass"?"account":action.field;switchPage(this._s,page);this._s.filters={...savedFilters,[action.field]:action.ids||[action.id]};this._render();const app=this._root.querySelector(".app");if(app)app.scrollTop=0;return;}
  if(openSuppliers){switchPage(this._s,"supplier");this._render();const app=this._root.querySelector(".app");if(app)app.scrollTop=0;return;}
  const supplier=e.target.closest?.("[data-supplier-pick]"),clear=e.target.closest?.("[data-supplier-clear]"),attention=e.target.closest?.("[data-supplier-attention]");
  if(supplier||clear){const ids=selectionIds(this._s.filters.supplier),id=supplier?.dataset.supplierPick;changeFilter(this._s,"supplier",clear||ids.length===1&&ids[0]===id?[]:[id]);this._s.supplierSignal="";this._render();return;}
  if(attention){this._s.supplierSignal=this._s.supplierSignal==="attention"?"":"attention";this._render();this._root.querySelector(".supplier-matrix")?.scrollIntoView?.({block:"nearest"});return;}
  if(this._s.page==="supplier"&&this._s.dimension==="supplier"){
   const explore=e.target.closest?.("[data-explore]");if(explore){const action=this._actions[+explore.dataset.explore],f=action?.filters.at(-1);if(f?.field==="supplier"){changeFilter(this._s,"supplier",[f.id]);this._s.supplierSignal="";this._render();return;}}
  }
  const sort=e.target.closest?.("[data-sort-column]");if(sort){this._sortMatrix(sort.dataset.sortColumn);return;}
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
  else switch(d.action){case"home":if(s.page==="supplier"){delete s.filters.supplier;s.supplierSignal="";}s.path=[];s.dimension=s.page;s.focus=s.page;s.expanded.clear();s.details=false;break;case"clear":this._closeCombo(false);s.filters={};s.path=[];s.query="";s.materialityMinValue="";s.materialityMinPercent="";s.materialityMode="and";s.supplierSignal="";s.dimension=s.page;s.focus=s.page;s.expanded.clear();s.details=false;break;case"details":s.details=true;s.detailFilters=[];s.offset=0;break;case"close-details":s.details=false;break;case"prev-detail":s.offset=Math.max(0,s.offset-100);break;case"next-detail":s.offset+=100;break;case"more":s.limit+=100;break;case"csv":this._export();return;default:return;}
  this._render();if(this._needs(s.dimension))this._load(s.dimension);
 }
 _export(){
  const s=this._s,periods=this._visiblePeriods||[],contents=s.page==="executive"&&this._executiveSnapshot?executiveCsv(this._executiveSnapshot,this._analysisCfg()):csvRows(this._matrixRows||[],this._totalNode||scenarioSeries(this._current||[]),periods,s,this._analysisCfg(),p=>this._pl(p));
  const blob=new Blob([contents],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="GA_"+s.page+"_"+s.b+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
}
if(!customElements.get("ga-explorer-v1020"))customElements.define("ga-explorer-v1020",Explorer);
})();
