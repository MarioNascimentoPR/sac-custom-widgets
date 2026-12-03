/* G&A Explorer 1.0.2 — configuração. Yuri Souza. */
(function(){
"use strict";
const defaults={group:"g4_O",account:"Conta",costCenter:"Centro de Custo",supplier:"Fornecedor",history:"Item Texto",document:"",lineItem:"",period:"",scenario:"",measureDimension:"",sourceAccount:"",valueAlias:"",measureToken:"",actualMember:"",scale:"unit",decimals:2,invertSign:false,deltaPolarity:"neutral",currencyLabel:"BRL",autoAccountDetail:true,gaCostCenters:""};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
class Panel extends HTMLElement{
 constructor(){super();this._root=this.attachShadow({mode:"open"});this._props={};this._cfg={...defaults};this._root.addEventListener("submit",e=>{e.preventDefault();this._save();});}
 connectedCallback(){this._render();}
 onCustomWidgetBeforeUpdate(p){this._update(p);}
 onCustomWidgetAfterUpdate(p){this._update(p);this._render();}
 _update(p={}){Object.assign(this._props,p);if("explorerConfig"in p){try{const c=typeof p.explorerConfig==="string"?JSON.parse(p.explorerConfig||"{}"):p.explorerConfig;this._cfg={...defaults,...c,scale:"unit",decimals:2};this._error="";}catch(_){this._error="Configuração JSON inválida.";}}}
 set explorerConfig(v){this._update({explorerConfig:v});if(this.isConnected)this._render();}
 get explorerConfig(){return JSON.stringify(this._cfg);}
 set widgetTitle(v){this._props.widgetTitle=v;if(this.isConnected)this._render();}
 get widgetTitle(){return this._props.widgetTitle||"G&A | Análise exploratória";}
 _input(k,label,note=""){return'<label>'+esc(label)+'<input name="'+k+'" value="'+esc(this._cfg[k])+'">'+(note?'<small>'+esc(note)+'</small>':"")+'</label>';}
 _select(k,label,items){return'<label>'+esc(label)+'<select name="'+k+'">'+items.map(([id,text])=>'<option value="'+id+'" '+(String(this._cfg[k])===id?"selected":"")+'>'+esc(text)+'</option>').join("")+'</select></label>';}
 _render(){
  const group=(label,html)=>'<fieldset><legend>'+esc(label)+'</legend>'+html+'</fieldset>';
  this._root.innerHTML='<style>:host{display:block;color:#254633;font:12px "Segoe UI",Arial,sans-serif}*{box-sizing:border-box}form{padding:12px}h2{font-size:17px}fieldset{border:1px solid #dce6df;border-radius:7px;margin:12px 0;padding:12px}legend{font-weight:650}label{display:grid;gap:5px;margin:10px 0}input,select,textarea{width:100%;padding:7px;border:1px solid #ccd9cf;border-radius:5px;font:inherit}small,p{color:#677a6c;line-height:1.5}small{font-size:10px}button{background:#2d563c;color:white;border:0;border-radius:5px;padding:10px 15px;font:inherit;cursor:pointer}button:disabled{opacity:.4}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #37794f;outline-offset:2px}.status{display:block;margin:10px 0}</style><form><h2>Configurar G&A Explorer · 1.0.2</h2><p>Valores em reais: 14 000 000,00. Os filtros usam as linhas do indicador selecionado no SAC; nenhuma lista manual é obrigatória.</p><label>Título<input name="widgetTitle" value="'+esc(this.widgetTitle)+'"></label>'+
   group("1. Dimensões",this._input("group","Grupo de conta")+this._input("account","Conta contábil")+this._input("costCenter","Centro de custo")+this._input("supplier","Fornecedor")+this._input("history","Histórico")+this._input("document","Documento (opcional)")+this._input("lineItem","Item do documento (opcional)"))+
   group("2. Período e versão",this._input("period","Dimensão mensal de data")+this._input("scenario","Dimensão de versão/cenário")+this._input("actualMember","Membro da versão Realizado"))+
   group("3. Origem e medida",this._input("sourceAccount","Conta/indicador de origem: selecione G&A","Membro do feed accounts. O escopo de despesas é o do indicador recebido; não use uma movimentação genérica sem filtro G&A.")+this._input("measureDimension","Dimensão de medidas")+this._input("measureToken","Membro da medida em reais","O rótulo BRL não converte moeda.")+this._input("valueAlias","Alias do valor bruto (opcional)"))+
   group("4. Apresentação",this._input("currencyLabel","Rótulo da moeda")+this._select("invertSign","Inverter sinal na apresentação",[["false","Não"],["true","Sim"]])+this._select("deltaPolarity","Avaliação da variação",[["neutral","Neutra"],["lower_better","Menor despesa é melhor"],["higher_better","Maior valor é melhor"]])+this._select("autoAccountDetail","Solicitar contas detalhadas ao conectar",[["true","Sim"],["false","Não"]])+'<small>Se a dimensão Conta chega como total agregado, solicita a apresentação plana quando a API SAC estiver disponível. Filtros de membros da origem são preservados.</small>')+
   '<details><summary>Restrição adicional de centros de custo (opcional)</summary><label>Códigos permitidos<textarea name="gaCostCenters" rows="4">'+esc(Array.isArray(this._cfg.gaCostCenters)?this._cfg.gaCostCenters.join("\n"):this._cfg.gaCostCenters)+'</textarea><small>Deixe vazio para usar o escopo do SAC. Preencha somente se desejar uma restrição adicional, com um código por linha ou separado por vírgula.</small></label></details>'+
   '<p>As opções dos filtros vêm de registros com movimento no indicador, respeitando o contexto. Centros de custo com apenas valores zero não aparecem na lista nem na matriz.</p><span class="status" role="status">'+esc(this._error||"")+'</span><button type="submit" '+(this._error?"disabled":"")+'>Aplicar configuração</button></form>';
 }
 _save(){
  if(this._error)return;const form=this._root.querySelector("form"),c={...this._cfg};
  for(const k of Object.keys(defaults)){const input=form.elements.namedItem(k);if(input)c[k]=input.value.trim();}
  c.gaCostCenters=[...new Set(String(c.gaCostCenters||"").split(/[,;\s]+/).map(v=>v.trim()).filter(Boolean))];c.scale="unit";c.decimals=2;c.invertSign=c.invertSign==="true";c.autoAccountDetail=c.autoAccountDetail==="true";
  const p={widgetTitle:form.elements.namedItem("widgetTitle").value.trim()||"G&A | Análise exploratória",explorerConfig:JSON.stringify(c)};this._cfg=c;Object.assign(this._props,p);this.dispatchEvent(new CustomEvent("propertiesChanged",{detail:{properties:p}}));this._root.querySelector(".status").textContent="Configuração aplicada.";
 }
}
if(!customElements.get("ga-explorer-styling"))customElements.define("ga-explorer-styling",Panel);
})();
