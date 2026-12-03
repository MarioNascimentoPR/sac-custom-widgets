/* G&A Explorer 1.0.2 — Yuri Souza.
   Scope follows the selected indicator and the rows delivered by SAC.
   Reference: Executive Budget Engine, evo-ga-table-drilldown.js, sourceFacts. */
(function(){
"use strict";
const F={group:"Grupo de conta",account:"Conta",costCenter:"Centro de custo",supplier:"Fornecedor"},K=Object.keys(F),ALL=[...K,"history","document","lineItem"];
const D={group:"g4_O",account:"Conta",costCenter:"Centro de Custo",supplier:"Fornecedor",history:"Item Texto",document:"",lineItem:"",period:"",scenario:"",measureDimension:"",sourceAccount:"",valueAlias:"",measureToken:"",actualMember:"",scale:"unit",decimals:2,invertSign:false,deltaPolarity:"neutral",currencyLabel:"BRL",autoAccountDetail:true,gaCostCenters:""};
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9@]/g,"");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bool=v=>v===true||v==="true";
function config(v){if(typeof v==="string"){try{v=JSON.parse(v||"{}");}catch(_){throw Error("Configuração JSON inválida.");}}return{...D,...(v&&typeof v==="object"&&!Array.isArray(v)?v:{}),scale:"unit",decimals:2};}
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
 for(const mask of masks){const sig=r=>JSON.stringify([r.period,...K.filter((k,i)=>!(mask&(1<<i))).map(k=>r[k].id)]);
  const details=new Set(tagged.filter(x=>x.m!==mask&&(x.m&mask)===x.m).map(x=>sig(x.r)));
  for(const x of tagged)if(x.m===mask&&details.has(sig(x.r)))remove.add(x.r);
 }return{records:records.filter(r=>!remove.has(r)),suppressed:remove.size};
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
 const aliases={group:resolve(cfg.group,["G4O"]),account:resolve(cfg.account,["CONTA"]),costCenter:resolve(cfg.costCenter,["CENTRODECUSTO","CENTROCUSTO","COSTCENTER"]),supplier:resolve(cfg.supplier,["FORNECEDOR"]),history:resolve(cfg.history,["ITEMTEXTO"]),document:resolve(cfg.document),lineItem:resolve(cfg.lineItem),period:resolve(cfg.period,["DATA","DATE","PERIODO","PERIOD","TIME","CALMONTH"],true),scenario:resolve(cfg.scenario,["VERSAO","VERSION","SCENARIO","CENARIO","CATEGORY"]),measureDimension:resolve(cfg.measureDimension,["@MEASUREDIMENSION","MEASURE","MEASURES","MEDIDA","MEDIDAS"])};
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
 const scenario=select(aliases.scenario,cfg.actualMember,"versão"),selected=raw.filter(r=>!aliases.scenario||member(r[aliases.scenario]).id===scenario),measure=select(aliases.measureDimension,cfg.measureToken,"medida",selected);
 const records=[];let skipped=0;
 for(let index=0;index<selected.length;index++){const r=selected[index];if(aliases.measureDimension&&member(r[aliases.measureDimension]).id!==measure)continue;const p=period(r[aliases.period]);if(!p){skipped++;continue;}let value;
  if(valueAlias){if(source&&!wide&&![source,String(am[source]?.id||source)].includes(member(r[source]).id))continue;value=numeric(r[valueAlias]);}
  else if(wide)value=numeric(r[source]);
  else{if(![source,String(am[source]?.id||source)].includes(member(r[source]).id))continue;const candidates=ma.length?ma:Object.keys(r).filter(k=>!excluded.has(k)&&!k.endsWith("_id")&&(typeof r[k]==="number"||(r[k]&&typeof r[k]==="object"&&("raw"in r[k]||"rawValue"in r[k]||"value"in r[k]))));const vals=candidates.map(k=>numeric(r[k])).filter(v=>v!==null);if(vals.length>1)throw Error("Há vários valores numéricos: configure o alias do valor bruto.");value=vals[0]??null;}
  if(value===null){skipped++;continue;}const row={period:p,value,index};for(const k of ALL)row[k]=aliases[k]?member(r[aliases[k]]):{id:"",label:"Sem informação",all:false};records.push(row);
 }
 const clean=dedupeTotals(records),allowed=ccList(cfg.gaCostCenters),allow=new Set(allowed.map(ccKey));
 // By default scope is the selected G&A indicator delivered by SAC. No member
 // catalogue, guessed cost-centre prefixes or compulsory manual lists are used.
 const scoped=allowed.length?clean.records.filter(r=>!r.costCenter.all&&allow.has(ccKey(r.costCenter.id))):clean.records;
 const activeCenters=new Set(scoped.filter(r=>!r.costCenter.all&&r.value!==0).map(r=>r.costCenter.id));
 const visibleRecords=scoped.filter(r=>r.costCenter.all||activeCenters.has(r.costCenter.id));
 return{cfg,records:visibleRecords,periods:[...new Set(scoped.map(r=>r.period))].sort(),aliases,dimIds,available:K.filter(k=>aliases[k]),sourceLabel:String(am[source]?.description||am[source]?.label||source||valueAlias),scenario,measure,skipped,suppressed:clean.suppressed,manualScope:allowed.length>0};
}
function filter(records,filters=[],query=""){const q=norm(query);return records.filter(r=>filters.every(f=>r[f.field]?.id===f.id&&!r[f.field]?.all)&&(!q||ALL.some(k=>norm(r[k]?.id).includes(q)||norm(r[k]?.label).includes(q))));}
function choices(records,k,filters=[],path=[],query=""){
 // Options come only from booked movements of the selected indicator and the
 // active context; zero-only members supplied by an unbooked result are omitted.
 const eligible=filter(records,[...filters,...path].filter(f=>f.field!==k),query).filter(r=>!r[k].all&&r.value!==0);
 return[...new Map(eligible.map(r=>[r[k].id,r[k]])).values()].sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
}
function aggregate(records,k,periods){const map=new Map();for(const r of records){const m=r[k];if(!m||m.all)continue;if(!map.has(m.id))map.set(m.id,{id:m.id,label:m.label,months:new Map(),records:[]});const g=map.get(m.id);g.months.set(r.period,(g.months.get(r.period)||0)+r.value);g.records.push(r);}return[...map.values()].map(g=>({...g,total:periods.reduce((s,p)=>s+(g.months.get(p)||0),0)}));}
function compare(a,b){return{a,b,delta:b-a,pct:a===0?null:(b-a)/Math.abs(a)*100,status:a===0?(b===0?"Sem movimento":"Base zero"):b===0?"Zerado":""};}
function money(v,invert=false,pct=false){if(v==null)return"—";return(v*(bool(invert)?-1:1)).toLocaleString("pt-BR",{minimumFractionDigits:pct?1:2,maximumFractionDigits:pct?1:2}).replace(/\./g," ")+(pct?"%":"");}
function switchPage(s,k){for(const f of s.path)s.filters[f.field]=f.id;s.path=[];s.page=k;s.dimension=k;s.focus=k;s.next=k==="group"?"account":k==="account"?"costCenter":"account";s.expanded.clear();s.details=false;s.limit=100;}
function changeFilter(s,k,id){if(id===null)delete s.filters[k];else s.filters[k]=id;if(k==="group"){delete s.filters.account;delete s.filters.costCenter;delete s.filters.supplier;s.path=[];}else{s.path=s.path.filter(f=>f.field!==k);if(k==="account"){delete s.filters.costCenter;delete s.filters.supplier;}}s.focus=k;s.expanded.clear();s.details=false;s.limit=100;}
const title=s=>({group:"Evolução do grupo de contas",account:"Evolução da conta",costCenter:"Evolução do centro de custo",supplier:"Evolução do fornecedor"}[s.focus||s.dimension]||"Evolução do G&A");
const Core={config,numeric,member,period,rowsOf,build,filter,choices,aggregate,compare,money,switchPage,changeFilter,title,dedupeTotals,ccList,ccKey,defaults:D,fields:F};
if(typeof module!=="undefined"&&module.exports)module.exports=Core;if(typeof HTMLElement==="undefined"||typeof customElements==="undefined")return;
const css=[
':host{display:block;min-height:380px;height:100%;font:13px "Segoe UI",Arial,sans-serif;color:#19382c}*{box-sizing:border-box}button,input,select{font:inherit}button{cursor:pointer;border:1px solid #d6e2da;border-radius:6px;padding:7px 11px;background:white;color:#28503b}button:hover{background:#edf4ef}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #287a54;outline-offset:2px}',
'.app{padding:18px;background:#f5f8f5;min-height:100%}.head{display:flex;justify-content:space-between;gap:15px;align-items:start}h1{font-size:24px;margin:0 0 5px;letter-spacing:-.5px}h2{font-size:14px;margin:0 0 10px}.muted,.note{font-size:11px;color:#677b6d;line-height:1.5}.note{margin:8px 0}.tabs{display:flex;gap:5px;margin:16px 0 12px;flex-wrap:wrap}.tabs button{background:transparent;border:0}.tabs button[aria-pressed=true]{background:#2b513a;color:#fff;font-weight:650}',
'.controls{display:flex;gap:9px;align-items:end;flex-wrap:wrap;margin:10px 0}label{display:grid;gap:5px;flex:1;min-width:130px;font-size:11px;color:#536b5a}input,select{width:100%;min-width:0;padding:8px;border:1px solid #d6e0d8;border-radius:5px;background:white;color:#1f3c2c}select{cursor:pointer}',
'.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.card,.panel{padding:15px;background:white;border:1px solid #dfe7e0;border-radius:9px}.card span{font-size:11px;color:#6c7b71;display:block}.card b{font-size:clamp(16px,2.1vw,25px);font-variant-numeric:tabular-nums;display:block;margin:7px 0 4px;white-space:nowrap}.card small{font-size:10px;color:#738378}.good{color:#17804e}.bad{color:#ae3b30}',
'.bread{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin:10px 0}.bread button{padding:5px 8px;font-size:11px}.insights{display:grid;grid-template-columns:1.2fr 1fr;gap:12px;margin:14px 0}.chart{display:block;width:100%;height:190px}.rank{display:grid;gap:6px}.rank button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;padding:5px 8px;text-align:left;font-size:11px}.rank span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bar{height:3px;background:#edf2ee;grid-column:1/-1}.bar i{display:block;height:3px;background:#5a876b}',
'.matrix{padding:0;max-height:520px;overflow:auto;position:relative}table{border-collapse:separate;border-spacing:0;width:100%;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}th,td{padding:9px 12px;text-align:right;border-bottom:1px solid #e9efea;background:white}th{position:sticky;top:0;z-index:2;background:#edf4ef;font-size:11px;color:#3b5b47}th:first-child,td:first-child{text-align:left;position:sticky;left:0;z-index:1;white-space:normal;min-width:240px;max-width:340px}th:first-child{z-index:3}tbody tr:nth-child(even) td{background:#fafcfb}.total td{font-weight:700;background:#eaf2ec!important}.child td:first-child{padding-left:34px}.rowname{display:flex;align-items:center;gap:6px}.rowname .name{border:0;background:transparent;padding:0;text-align:left;flex:1;font-weight:inherit}.small{padding:2px 5px;font-size:11px}.a{background:#f7f8f4!important}.b{background:#f0f5ef!important}',
'.notice{padding:11px 14px;background:#fff7df;border:1px solid #eee0b8;border-radius:6px;margin:10px 0;font-size:12px;line-height:1.5}.notice button{margin:5px 8px 0 0}.error{padding:22px;background:white;border:1px solid #dee7df;border-radius:8px;line-height:1.6}.wraphead{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0 8px}.list{overflow:auto;max-height:480px}.list td{white-space:normal;min-width:130px;max-width:340px}.list th:first-child,.list td:first-child{min-width:100px}.pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;margin-top:10px}',
'@media(max-width:750px){.app{padding:10px}.insights{grid-template-columns:1fr}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}h1{font-size:20px}.head{flex-wrap:wrap}label{min-width:120px}.card b{font-size:20px}}'
].join("");
class Explorer extends HTMLElement{
 constructor(){super();this._root=this.attachShadow({mode:"open"});this._props={};this._binding=null;this._requests=new Map();this._generation=0;this._s={page:"group",dimension:"group",focus:"group",next:"account",filters:{},path:[],expanded:new Set(),query:"",from:"",to:"",a:"",b:"",sort:"delta",details:false,detailFilters:[],offset:0,limit:100};this._root.addEventListener("change",e=>this._change(e));this._root.addEventListener("click",e=>this._click(e));}
 connectedCallback(){this._render();}
 onCustomWidgetBeforeUpdate(p){this._update(p);}
 onCustomWidgetAfterUpdate(p){this._update(p);this._render();}
 onCustomWidgetResize(){}
 _update(p={}){if("explorerConfig"in p&&p.explorerConfig!==this._props.explorerConfig){this._generation++;this._requests.clear();this._s.path=[];this._s.expanded.clear();this._s.details=false;}Object.assign(this._props,p);if("financialData"in p)this._binding=p.financialData;}
 set financialData(v){this._binding=v;if(this.isConnected)this._render();}
 get financialData(){return this._binding;}
 set explorerConfig(v){this._update({explorerConfig:v});if(this.isConnected)this._render();}
 get explorerConfig(){return this._props.explorerConfig||"{}";}
 set widgetTitle(v){this._props.widgetTitle=v;if(this.isConnected)this._render();}
 get widgetTitle(){return this._props.widgetTitle||"G&A | Análise exploratória";}
 _handle(){try{return this.dataBindings?.getDataBinding?.("financialData")||this.dataBindings?.financialData||(typeof this._binding?.getDataSource==="function"?this._binding:null);}catch(_){return null;}}
 _getBinding(){return this._binding||this._handle();}
 _filters(){return Object.entries(this._s.filters).map(([field,id])=>({field,id}));}
 _detail(k,rows=this._model?.records||[]){return rows.some(r=>!r[k].all&&r.value!==0);}
 _needs(k){const m=this._model;if(!m?.aliases[k])return false;const r=filter(m.records,[...this._filters(),...this._s.path].filter(f=>f.field!==k),this._s.query);return r.some(r=>r[k].all)&&!this._detail(k,r);}
 _fmt(v,pct=false){return money(v,this._model.cfg.invertSign,pct);}
 _good(d){if(!d||this._model.cfg.deltaPolarity==="neutral")return"";const v=d*(bool(this._model.cfg.invertSign)?-1:1);return(this._model.cfg.deltaPolarity==="lower_better"?v<0:v>0)?"good":"bad";}
 _pl(p){return p?new Date(+p.slice(0,4),+p.slice(5)-1,1).toLocaleDateString("pt-BR",{month:"short",year:"2-digit"}):"—";}
 _options(list,value,empty=""){return(empty?'<option value="">'+esc(empty)+'</option>':"")+list.map(x=>{const id=typeof x==="string"?x:x.id,label=typeof x==="string"?this._pl(x):x.label;return'<option value="'+esc(id)+'" '+(id===value?"selected":"")+'>'+esc(label)+'</option>';}).join("");}
 _select(label,k,list,value,empty="",disabled=false){return'<label>'+esc(label)+'<select data-control="'+k+'" '+(disabled?"disabled":"")+'>'+this._options(list,value,empty)+'</select></label>';}
 _action(filters,next,label){const id=this._actions.length;this._actions.push({filters,next,label});return id;}
 async _load(k,retry=false){
  if(!K.includes(k))return;if(retry)this._requests.delete(k);if(this._requests.has(k)||!this._needs(k))return;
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
  this._actions=[];
  try{const m=build(this._getBinding(),this.explorerConfig);this._model=m;
   if(!m.records.length){this._root.innerHTML='<style>'+css+'</style><div class="app"><h1>'+esc(this.widgetTitle)+'</h1><div class="error">Aguardando dados do indicador G&A no SAC, ou sem registros nos filtros da origem.'+(m.skipped?' '+m.skipped+' registros sem valor bruto/período válido.':"")+'</div></div>';return;}
   const s=this._s,periods=m.periods,available=m.available;for(const k of K)if(!this._needs(k))this._requests.delete(k);
   if(!periods.includes(s.from))s.from=periods[0];if(!periods.includes(s.to))s.to=periods.at(-1);if(!periods.includes(s.a))s.a=periods.at(-2)||periods.at(-1);if(!periods.includes(s.b))s.b=periods.at(-1);
   const vp=periods.filter(p=>p>=s.from&&p<=s.to),filters=this._filters(),rows=filter(m.records,[...filters,...s.path],s.query),totals=new Map(periods.map(p=>[p,0]));
   for(const r of rows)totals.set(r.period,totals.get(r.period)+r.value);this._current=rows;this._visiblePeriods=vp;
   const rootExists=available.includes(s.page);if(!available.includes(s.dimension))s.dimension=available[0];
   if(s.next&&(!available.includes(s.next)||s.next===s.dimension||s.path.some(f=>f.field===s.next)))s.next=available.find(k=>k!==s.dimension&&!s.path.some(f=>f.field===k))||"";
   const list=aggregate(rows,s.dimension,vp),delta=g=>(g.months.get(s.b)||0)-(g.months.get(s.a)||0);
   list.sort((a,b)=>s.sort==="name"?a.label.localeCompare(b.label,"pt-BR"):s.sort==="current"?Math.abs(b.months.get(s.b)||0)-Math.abs(a.months.get(s.b)||0):Math.abs(delta(b))-Math.abs(delta(a)));
   const controls=K.filter(k=>available.includes(k)).map(k=>{const items=choices(m.records,k,filters,s.path,s.query).map(x=>({id:JSON.stringify(x.id),label:x.label})),pending=this._needs(k);return this._select(F[k],"filter:"+k,items,k in s.filters?JSON.stringify(s.filters[k]):"",pending?"Aguardando detalhamento":items.length?"Todos":"Sem movimento no contexto",pending);}).join("");
   const c=compare(totals.get(s.a)||0,totals.get(s.b)||0),card=(label,value,note,cl="")=>'<div class="card"><span>'+esc(label)+'</span><b class="'+cl+'">'+esc(value)+'</b><small>'+esc(note)+'</small></div>';
   const cards=card("Mês de referência",this._fmt(c.a),this._pl(s.a))+card("Mês de análise",this._fmt(c.b),this._pl(s.b))+card("Variação absoluta",this._fmt(c.delta),this._pl(s.b)+" − "+this._pl(s.a),this._good(c.delta))+card("Variação percentual",this._fmt(c.pct,true),c.status||"(análise − referência) / |referência|");
   const bread='<button data-action="home">Visão completa</button>'+s.path.map((f,i)=>'<span>›</span><button data-bread="'+i+'">'+esc(F[f.field]+": "+f.label)+'</button>').join("");
   const rank=list.slice().sort((a,b)=>Math.abs(delta(b))-Math.abs(delta(a))).slice(0,8),max=Math.max(1,...rank.map(g=>Math.abs(delta(g))));
   const ranking=rank.map(g=>{const id=this._action([{field:s.dimension,id:g.id,label:g.label}],s.next,g.label);return'<button data-explore="'+id+'"><span>'+esc(g.label)+'</span><b class="'+this._good(delta(g))+'">'+this._fmt(delta(g))+'</b><div class="bar"><i style="width:'+Math.abs(delta(g))/max*100+'%"></i></div></button>';}).join("");
   const needAccount=this._needs("account"),needCurrent=this._needs(s.dimension),notices=[...(needAccount?["account"]:[]),...(needCurrent&&s.dimension!=="account"?[s.dimension]:[])].map(k=>this._notice(k)).join("");
   const table=this._table(list,vp,totals,vp.reduce((v,p)=>v+(totals.get(p)||0),0)),labels=[...filters,...s.path].map(f=>f.label||choices(m.records,f.field).find(x=>x.id===f.id)?.label||f.id);
   this._root.innerHTML='<style>'+css+'</style><div class="app"><div class="head"><div><h1>'+esc(this.widgetTitle)+'</h1><div class="muted">'+esc(m.cfg.currencyLabel)+' · reais · '+esc(m.sourceLabel)+(m.measure?' · '+esc(m.measure):"")+(m.scenario?' · '+esc(m.scenario):"")+' · v1.0.2</div></div><button data-action="csv">Exportar tabela CSV</button></div>'+
    '<nav class="tabs" aria-label="Visões de análise">'+K.map(k=>'<button data-page="'+k+'" aria-pressed="'+(s.page===k)+'">'+esc(F[k])+'</button>').join("")+'</nav><div class="controls">'+controls+'</div><div class="controls">'+this._select("Exibir a partir de","from",periods,s.from)+this._select("Exibir até","to",periods,s.to)+this._select("Mês de referência","a",periods,s.a)+this._select("Mês de análise","b",periods,s.b)+'<label>Buscar nos dados e histórico<input type="search" data-control="query" value="'+esc(s.query)+'" placeholder="Texto ou código"></label><button data-action="clear">Limpar filtros</button></div>'+notices+
    (rootExists?'<div class="cards">'+cards+'</div><div class="bread">'+bread+'</div><div class="controls">'+this._select("Agrupar por","dimension",available.filter(k=>!s.path.some(f=>f.field===k)).map(k=>({id:k,label:F[k]})),s.dimension)+this._select("Quebrar por","next",available.filter(k=>k!==s.dimension&&!s.path.some(f=>f.field===k)).map(k=>({id:k,label:F[k]})),s.next,"Sem quebra")+this._select("Ordenar por","sort",[{id:"delta",label:"Maior variação absoluta"},{id:"current",label:"Maior valor no mês de análise"},{id:"name",label:"Nome"}],s.sort)+'<button data-action="details">Ver registros do contexto</button></div>'+
    '<div class="insights"><section class="panel"><h2>'+esc(title(s))+'</h2><p class="note">'+esc(labels.length?labels.join(" · "):"Somatório dos itens do contexto")+'</p>'+this._chart(vp,totals)+'</section><section class="panel"><h2>Maiores variações · '+esc(F[s.dimension])+'</h2><div class="rank">'+(ranking||'<p class="muted">Sem itens detalhados neste contexto.</p>')+'</div></section></div><div class="wraphead"><h2>Matriz mensal · '+esc(F[s.dimension])+'</h2><span class="muted">'+list.length+' itens · + abre a quebra; o nome explora o item</span></div><section class="panel matrix">'+table+'</section><p class="note">Valores em reais. Filtros listam apenas itens com movimento no indicador recebido e no contexto selecionado. O escopo G&A deve estar definido na origem SAC. Comparações usam os meses selecionados; o total exibido soma o intervalo da matriz.'+(m.skipped?' '+m.skipped+' registros sem valor/período válido foram excluídos.':"")+(m.suppressed?' '+m.suppressed+' totais sobrepostos ao detalhe foram desconsiderados.':"")+'</p>'+(s.details?this._details():""):
    '<div class="error">Inclua '+esc(F[s.page])+' no feed e configure seu campo no painel de estilo.</div>')+'</div>';
   if(needAccount&&bool(m.cfg.autoAccountDetail)&&!this._requests.has("account"))Promise.resolve().then(()=>this._load("account"));
  }catch(e){this._root.innerHTML='<style>'+css+'</style><div class="app"><h1>'+esc(this.widgetTitle)+'</h1><div class="error"><b>Configuração dos dados</b><p>'+esc(e.message)+'</p></div></div>';}
 }
 _table(list,periods,totals,total){
  const s=this._s;this._matrixRows=[];const cells=g=>{const c=compare(g.months.get(s.a)||0,g.months.get(s.b)||0);return periods.map(p=>'<td>'+this._fmt(g.months.get(p)||0)+'</td>').join("")+'<td>'+this._fmt(g.total)+'</td><td class="a">'+this._fmt(c.a)+'</td><td class="b">'+this._fmt(c.b)+'</td><td class="'+this._good(c.delta)+'">'+this._fmt(c.delta)+'</td><td>'+this._fmt(c.pct,true)+(c.status?' <small>'+esc(c.status)+'</small>':"")+'</td>';};
  const render=(g,k,parents=[],child=false)=>{const id=this._action([...parents,{field:k,id:g.id,label:g.label}],s.next,g.label),open=s.expanded.has(JSON.stringify([k,g.id]));this._matrixRows.push({...g,label:(child?"  ":"")+g.label});return'<tr class="'+(child?"child":"")+'"><td><div class="rowname">'+(!child&&s.next?'<button class="small" data-expand="'+id+'" aria-expanded="'+open+'" aria-label="'+esc((open?"Recolher ":"Abrir ")+g.label)+'">'+(open?"−":"+")+'</button>':"")+'<button class="name" data-explore="'+id+'">'+esc(g.label)+'</button><button class="small" data-detail="'+id+'" aria-label="'+esc("Ver registros de "+g.label)+'">⋯</button></div></td>'+cells(g)+'</tr>';};
  let body="";for(const g of list.slice(0,s.limit)){body+=render(g,s.dimension);if(s.next&&s.expanded.has(JSON.stringify([s.dimension,g.id]))){const children=aggregate(g.records,s.next,periods).sort((a,b)=>Math.abs(b.total)-Math.abs(a.total));if(!children.length&&g.records.some(r=>r[s.next].all))body+='<tr><td colspan="'+(periods.length+6)+'">'+this._notice(s.next,true)+'</td></tr>';for(const child of children.slice(0,100))body+=render(child,s.next,[{field:s.dimension,id:g.id,label:g.label}],true);if(children.length>100)body+='<tr><td colspan="'+(periods.length+6)+'">Entre no item principal para visualizar os demais '+(children.length-100)+' itens.</td></tr>';}}
  if(!list.length)body='<tr><td colspan="'+(periods.length+6)+'">'+(this._current.length?'O SAC ainda não retornou itens detalhados desta dimensão.':'Sem registros para os filtros selecionados.')+'</td></tr>';
  if(list.length>s.limit)body+='<tr><td colspan="'+(periods.length+6)+'"><button data-action="more">Mostrar mais 100 itens</button> · '+s.limit+' de '+list.length+'</td></tr>';
  return'<table><thead><tr><th>'+esc(F[s.dimension])+'</th>'+periods.map(p=>'<th>'+esc(this._pl(p))+'</th>').join("")+'<th>Total exibido</th><th>Ref. '+esc(this._pl(s.a))+'</th><th>Análise '+esc(this._pl(s.b))+'</th><th>Δ absoluto</th><th>Δ %</th></tr></thead><tbody>'+body+'<tr class="total"><td>Total do contexto</td>'+cells({months:totals,total})+'</tr></tbody></table>';
 }
 _chart(periods,totals){
  if(!periods.length)return'<p class="muted">Sem meses no intervalo.</p>';const sign=bool(this._model.cfg.invertSign)?-1:1,values=periods.map(p=>(totals.get(p)||0)*sign),lo=Math.min(0,...values),hi=Math.max(0,...values),range=hi-lo||1,x=i=>145+(periods.length>1?i*500/(periods.length-1):250),y=v=>130-(v-lo)*100/range,labels=[0,Math.floor((periods.length-1)/2),periods.length-1].filter((v,i,a)=>a.indexOf(v)===i);
  return'<svg class="chart" viewBox="0 0 690 160" role="img" aria-label="'+esc(title(this._s))+'"><line x1="145" x2="645" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#dae4dc"/><polyline fill="none" stroke="#427856" stroke-width="2.5" points="'+values.map((v,i)=>x(i)+","+y(v)).join(" ")+'"/>'+values.map((v,i)=>'<circle fill="#427856" r="3" cx="'+x(i)+'" cy="'+y(v)+'"><title>'+esc(this._pl(periods[i])+": "+this._fmt(totals.get(periods[i])||0))+'</title></circle>').join("")+labels.map(i=>'<text font-size="11" fill="#697d70" text-anchor="middle" x="'+x(i)+'" y="153">'+esc(this._pl(periods[i]))+'</text>').join("")+'<text font-size="12" fill="#697d70" x="3" y="24">'+esc(this._fmt(hi/sign))+'</text><text font-size="12" fill="#697d70" x="3" y="130">'+esc(this._fmt(lo/sign))+'</text></svg>';
 }
 _details(){
  const s=this._s,list=filter(this._current,s.detailFilters).filter(r=>r.period===s.a||r.period===s.b),columns=ALL.filter(k=>this._model.aliases[k]),labels={...F,history:"Histórico",document:"Documento",lineItem:"Item"};s.offset=Math.min(s.offset,Math.max(0,Math.floor((list.length-1)/100)*100));
  return'<section class="panel" style="margin-top:14px"><div class="wraphead"><h2>Registros dos meses comparados'+(s.detailFilters.length?' · '+esc(s.detailFilters.map(f=>f.label).join(" / ")):"")+'</h2><button data-action="close-details">Fechar</button></div><p class="note">O histórico pode se repetir. Documento e item precisam estar no modelo para distinguir lançamentos. '+list.length+' registros.</p><div class="list"><table><thead><tr><th>Mês</th>'+columns.map(k=>'<th>'+esc(labels[k])+'</th>').join("")+'<th>Valor (R$)</th></tr></thead><tbody>'+list.slice(s.offset,s.offset+100).map(r=>'<tr><td>'+esc(this._pl(r.period))+'</td>'+columns.map(k=>'<td>'+esc(r[k].all?"Total da dimensão":r[k].label)+'</td>').join("")+'<td>'+this._fmt(r.value)+'</td></tr>').join("")+'</tbody></table></div><div class="pager"><button data-action="prev-detail" '+(s.offset===0?"disabled":"")+'>Anterior</button><span>'+(list.length?s.offset+1:0)+'–'+Math.min(list.length,s.offset+100)+' / '+list.length+'</span><button data-action="next-detail" '+(s.offset+100>=list.length?"disabled":"")+'>Próximo</button></div></section>';
 }
 _change(e){const el=e.target,k=el.dataset.control;if(!k)return;const s=this._s;if(k.startsWith("filter:"))changeFilter(s,k.slice(7),el.value===""?null:JSON.parse(el.value));else{s[k]=el.value;if(k==="dimension"){s.focus=s.dimension;s.expanded.clear();s.details=false;s.limit=100;}if(k==="next")s.expanded.clear();}if(k==="from"&&s.from>s.to)s.to=s.from;if(k==="to"&&s.to<s.from)s.from=s.to;s.offset=0;this._render();if(["dimension","next"].includes(k)&&s[k]&&this._needs(s[k]))this._load(s[k]);}
 _click(e){
  const el=e.target.closest("button");if(!el)return;const d=el.dataset,s=this._s;
  if(d.page){switchPage(s,d.page);this._render();if(this._needs(d.page))this._load(d.page);return;}
  if(d.load){this._load(d.load,true);return;}
  if(d.bread!==undefined){s.path=s.path.slice(0,+d.bread+1);s.focus=s.path.at(-1)?.field||s.page;s.dimension=this._model.available.find(k=>!s.path.some(f=>f.field===k))||s.page;s.expanded.clear();s.details=false;}
  else if(d.expand!==undefined){const a=this._actions[+d.expand],f=a.filters.at(-1),key=JSON.stringify([f.field,f.id]);s.expanded.has(key)?s.expanded.delete(key):s.expanded.add(key);this._render();if(s.next&&this._needs(s.next))this._load(s.next);return;}
  else if(d.explore!==undefined){const a=this._actions[+d.explore],path=[...s.path,...a.filters],next=this._model.available.filter(k=>!path.some(f=>f.field===k));s.focus=a.filters.at(-1).field;if(!next.length){s.details=true;s.detailFilters=a.filters;s.offset=0;}else{s.path=path;s.dimension=next.includes(a.next)?a.next:next[0];s.expanded.clear();s.details=false;s.limit=100;}}
  else if(d.detail!==undefined){s.details=true;s.detailFilters=this._actions[+d.detail].filters;s.offset=0;}
  else switch(d.action){case"home":s.path=[];s.dimension=s.page;s.focus=s.page;s.expanded.clear();s.details=false;break;case"clear":s.filters={};s.path=[];s.query="";s.dimension=s.page;s.focus=s.page;s.expanded.clear();s.details=false;break;case"details":s.details=true;s.detailFilters=[];s.offset=0;break;case"close-details":s.details=false;break;case"prev-detail":s.offset=Math.max(0,s.offset-100);break;case"next-detail":s.offset+=100;break;case"more":s.limit+=100;break;case"csv":this._export();return;default:return;}
  this._render();if(this._needs(s.dimension))this._load(s.dimension);
 }
 _export(){
  const s=this._s,periods=this._visiblePeriods||[],quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"',safe=v=>/^\s*[=+\-@\t\r]/.test(v)?"'"+v:v,rows=[[F[s.dimension],...periods.map(p=>this._pl(p)),"Total exibido","Referência "+s.a,"Análise "+s.b,"Δ absoluto","Δ %"]];
  for(const g of this._matrixRows||[]){const c=compare(g.months.get(s.a)||0,g.months.get(s.b)||0);rows.push([safe(g.label),...periods.map(p=>this._fmt(g.months.get(p)||0)),this._fmt(g.total),this._fmt(c.a),this._fmt(c.b),this._fmt(c.delta),this._fmt(c.pct,true)]);}
  const totals=new Map();for(const r of this._current||[])totals.set(r.period,(totals.get(r.period)||0)+r.value);const c=compare(totals.get(s.a)||0,totals.get(s.b)||0);rows.push(["Total do contexto",...periods.map(p=>this._fmt(totals.get(p)||0)),this._fmt(periods.reduce((v,p)=>v+(totals.get(p)||0),0)),this._fmt(c.a),this._fmt(c.b),this._fmt(c.delta),this._fmt(c.pct,true)]);
  const blob=new Blob(["\uFEFF"+rows.map(r=>r.map(quote).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="GA_"+s.page+"_"+s.b+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
}
if(!customElements.get("ga-explorer"))customElements.define("ga-explorer",Explorer);
})();
