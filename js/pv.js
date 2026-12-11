/* =========================================================
   Instalacja fotowoltaiczna – strona DC (PN-EN 62446-1, PN-HD 60364-7-712)
   ========================================================= */

/* Rezystancja izolacji generatora PV wg PN-EN 62446-1 (tab. 2):
   napięcie systemu < 120 V → 250 V, ≥ 0,5 MΩ; 120–500 V → 500 V, ≥ 1 MΩ; > 500 V → 1000 V, ≥ 1 MΩ */
const PV_ISO = {'250':{u:250,min:0.5}, '500':{u:500,min:1}, '1000':{u:1000,min:1}};
function pvOn(p){ return !!(p && p.pv && p.pv.on); }
function pvData(p){ p=p||P(); p.pv=p.pv||{on:false, modul:'', vocStc:'', iscStc:'', beta:'', falownik:'', moc:'', g:'', tmod:'', tolVoc:'5', tolIsc:'10', stringi:[], funk:{}}; p.pv.stringi=p.pv.stringi||[]; p.pv.funk=p.pv.funk||{}; return p.pv; }
function pvVocExp(s,pv){ // oczekiwane Voc stringu: n × Voc(STC), z korektą temperaturową, jeśli podano β i temperaturę modułów
  const n=num(s.n), v=num(pv.vocStc); if(!n||!v) return null;
  const b=num(pv.beta), t=num(pv.tmod);
  return n*v*((b!==null&&t!==null)?(1+b/100*(t-25)):1);
}
function pvIscExp(s,pv){ // oczekiwany Isc: Isc(STC) × G/1000 (gdy podano nasłonecznienie)
  const i=num(pv.iscStc), g=num(pv.g); if(!i||!g) return null; return i*g/1000;
}
function pvSysU(s,pv){ const n=num(s.n), v=num(pv.vocStc); return (n&&v)?n*v:null; }
function pvIsoSel(s,pv){ if(s.uIso && PV_ISO[s.uIso]) return s.uIso; const u=pvSysU(s,pv); if(u===null) return '1000'; return u<120?'250':u<=500?'500':'1000'; }
function pvDev(meas,exp){ const m=num(meas); if(m===null||!exp) return null; return (m-exp)/exp*100; }
function evPvString(s,pv){
  const errs=[], warns=[];
  if(s.pol==='nie') errs.push('odwrócona biegunowość');
  const dv=pvDev(s.voc,pvVocExp(s,pv)), tv=num(pv.tolVoc)??5;
  if(dv!==null && Math.abs(dv)>tv) errs.push('Voc odbiega o '+fmt(dv,1)+'%');
  const di=pvDev(s.isc,pvIscExp(s,pv)), ti=num(pv.tolIsc)??10;
  if(di!==null && Math.abs(di)>ti) warns.push('Isc odbiega o '+fmt(di,1)+'%');
  const c=PV_ISO[pvIsoSel(s,pv)];
  const isoK = s.isoMet==='zw' ? ['isoZw'] : ['isoP','isoM'];
  isoK.forEach(k=>{ if(filled(s[k]) && num(s[k])<c.min) errs.push('izolacja < '+fmt(c.min,c.min<1?1:0)+' MΩ'); });
  const need=['voc','isc',...isoK];
  const any=need.some(k=>filled(s[k]))||s.pol;
  if(!any) return {s:'none',t:'brak'};
  if(errs.length) return {s:'bad',t:[...new Set(errs)].join('; ')};
  if(!need.every(k=>filled(s[k]))||!s.pol) return {s:'warn',t:'niekompletny'};
  if(warns.length) return {s:'warn',t:warns.join('; ')+' – sprawdź nasłonecznienie'};
  return {s:'ok',t:'pozytywna'};
}
const PV_FUNK = [
  {k:'f1', t:'Rozłącznik DC – działanie (załączenie / wyłączenie)'},
  {k:'f2', t:'Falownik – uruchomienie, synchronizacja z siecią, brak błędów na wyświetlaczu'},
  {k:'f3', t:'Zanik napięcia sieci (wyłączenie zabezpieczenia AC falownika) – falownik przestaje oddawać energię'}
];
function pvStatus(p){
  const pv=pvData(p); let m=0;
  if(!pv.stringi.length) m++;
  pv.stringi.forEach(s=>{ const need=['voc','isc',...(s.isoMet==='zw'?['isoZw']:['isoP','isoM'])]; if(!s.pol || !need.every(k=>filled(s[k]))) m++; });
  PV_FUNK.forEach(f=>{ if(!pv.funk[f.k]) m++; });
  return {done:m===0, missing:m, unit:'pomiarów'};
}
function pvFindings(p){
  if(!pvOn(p)) return [];
  const pv=pvData(p), out=[];
  pv.stringi.forEach(s=>{ const e=evPvString(s,pv); if(e.s==='bad') out.push(`PV ${s.nazwa}: ${e.t}.`); });
  PV_FUNK.forEach(f=>{ if(pv.funk[f.k]==='nie') out.push(`PV – próba funkcjonalna: ${f.t} – NIE.`); });
  return out;
}

/* --- widok kroku --- */
function vPv(p){
  const pv=pvData(p);
  const f=(k,l,ph='')=>`<label class="f"><span>${l}</span><input ${['vocStc','iscStc','beta','moc','g','tmod','tolVoc','tolIsc'].includes(k)?'class="num" inputmode="decimal"':'type="text"'} value="${esc(pv[k]||'')}" placeholder="${ph}" onchange="setPv('${k}',this.value)"></label>`;
  const rows=pv.stringi.map(s=>{
    const vexp=pvVocExp(s,pv), iexp=pvIscExp(s,pv), sel=pvIsoSel(s,pv), c=PV_ISO[sel], dv=pvDev(s.voc,vexp), di=pvDev(s.isc,iexp), zw=s.isoMet==='zw';
    const inp=(k,l,u)=>`<div class="cell"><label>${l}</label>${measInput(s[k],`setPvS('${s.id}','${k}',this.value)`,s.nazwa+' '+l,`ocrPv('${s.id}','${k}','${u}')`)}</div>`;
    return `<div class="card"><div class="row" style="margin-bottom:8px"><input type="text" class="grow" value="${esc(s.nazwa)}" aria-label="Nazwa stringu" onchange="setPvS('${s.id}','nazwa',this.value,true)"><span id="ev-pv-${s.id}">${badge(evPvString(s,pv))}</span></div>
      <div class="meas c2"><div class="cell"><label>Liczba modułów</label><input class="num" inputmode="numeric" value="${esc(s.n||'')}" onchange="setPvS('${s.id}','n',this.value,true)" aria-label="${esc(s.nazwa)} liczba modułów"></div>
      <div class="cell"><label>Biegunowość</label><div class="seg"><button class="${s.pol==='tak'?'on-tak':''}" onclick="setPvS('${s.id}','pol','tak',true)">Poprawna</button><button class="${s.pol==='nie'?'on-nie':''}" onclick="setPvS('${s.id}','pol','nie',true)">Błędna</button></div></div></div>
      <div class="meas c2" style="margin-top:8px">${inp('voc','Voc zmierzone [V]','V')}${inp('isc','Isc zmierzony [A]','A')}</div>
      <p class="small muted" style="margin:4px 0 8px">Oczekiwane: Voc ${vexp?fmt(vexp,0)+' V':'– (podaj Voc STC i liczbę modułów)'}${dv!==null?` (różnica ${fmt(dv,1)}%)`:''} · Isc ${iexp?fmt(iexp,2)+' A':'– (podaj Isc STC i nasłonecznienie)'}${di!==null?` (różnica ${fmt(di,1)}%)`:''}</p>
      <label class="f" style="margin-bottom:8px"><span>Rezystancja izolacji – napięcie probiercze</span><select onchange="setPvS('${s.id}','uIso',this.value,true)"><option value="" ${!s.uIso?'selected':''}>automatycznie wg napięcia stringu (${PV_ISO[pvIsoSel({n:s.n},pv)].u} V)</option>${Object.entries(PV_ISO).map(([k,v])=>`<option value="${k}" ${s.uIso===k?'selected':''}>${v.u} V – wymagane ≥ ${fmt(v.min,v.min<1?1:0)} MΩ</option>`).join('')}</select></label>
      <div class="seg" style="margin-bottom:8px"><button class="${!zw?'on':''}" onclick="setPvS('${s.id}','isoMet','',true)">(+)–PE i (−)–PE</button><button class="${zw?'on':''}" onclick="setPvS('${s.id}','isoMet','zw',true)">(+ i −) zwarte – PE</button></div>
      <div class="meas c2">${zw?inp('isoZw','R (+−)–PE [MΩ]','MΩ'):inp('isoP','R (+)–PE [MΩ]','MΩ')+inp('isoM','R (−)–PE [MΩ]','MΩ')}</div>
      <div class="btns" style="margin-top:8px"><button class="btn sm" onclick="dupPvS('${s.id}')">${ico('copy')} Duplikuj string</button><button class="btn sm danger" onclick="delPvS('${s.id}')">Usuń</button></div></div>`;
  }).join('');
  const funk=PV_FUNK.map(fu=>{ const v=pv.funk[fu.k]; return `<div style="margin-bottom:8px"><div class="small" style="margin-bottom:4px">${esc(fu.t)}</div>
    <div class="seg"><button class="${v==='tak'?'on-tak':''}" onclick="setPvF('${fu.k}','tak')">Tak</button><button class="${v==='nie'?'on-nie':''}" onclick="setPvF('${fu.k}','nie')">Nie</button><button class="${v==='nd'?'on-nd':''}" onclick="setPvF('${fu.k}','nd')">N/d</button></div></div>`; }).join('');
  return `<h2>Instalacja PV – strona DC</h2><p class="lead">Próby wg PN-EN 62446-1 (kategoria 1): biegunowość, napięcie obwodu otwartego Voc, prąd Isc, rezystancja izolacji, próby funkcjonalne. Strona AC (obwód falownika) jest badana w poprzednich krokach jak każdy obwód.</p>
   <div class="warnbox">Generator PV jest pod napięciem przy każdym oświetleniu. Pomiar izolacji wykonuj przy otwartym rozłączniku DC, odłączonym falowniku i ogranicznikach przepięć DC, przyrządem przystosowanym do napięcia stringów.</div>
   <div class="card"><h3>Dane generatora PV</h3>
    ${f('modul','Moduły – producent i typ')}
    <div class="meas">${f('vocStc','Voc STC [V]')}${f('iscStc','Isc STC [A]')}${f('beta','β Voc [%/°C]','np. -0,28')}</div>
    <div class="meas c2">${f('falownik','Falownik – producent i typ')}${f('moc','Moc instalacji [kWp]')}</div></div>
   <div class="card"><h3>Warunki pomiaru</h3>
    <div class="meas c2">${f('g','Nasłonecznienie G [W/m²]')}${f('tmod','Temperatura modułów [°C]')}</div>
    <div class="meas c2">${f('tolVoc','Dopuszczalna różnica Voc [%]')}${f('tolIsc','Dopuszczalna różnica Isc [%]')}</div>
    <p class="small muted" style="margin:0">Voc porównywane z n × Voc(STC), skorygowanym o temperaturę, gdy podano β i temperaturę modułów. Isc porównywany z Isc(STC) × G/1000. Dopuszczalne różnice ustawiasz sam – norma każe porównać wynik z wartością oczekiwaną; duża różnica Voc wskazuje zwykle na błędną liczbę modułów lub uszkodzenie.</p></div>
   <div class="groupt">Stringi (${pv.stringi.length})</div>
   ${rows||'<div class="card muted">Brak stringów.</div>'}
   <button class="btn block" style="margin-bottom:6px" onclick="addPvS()">${ico('plus')} Dodaj string</button>
   <div class="groupt">Próby funkcjonalne</div><div class="card">${funk}</div>`;
}
function setPv(k,v){ pvData()[k]=v; save(); render(); }
function setPvS(id,k,v,rer){ const pv=pvData(); const s=pv.stringi.find(x=>x.id===id); if(!s) return; s[k]=v; save(); refreshStepper();
  if(rer) render(); else { const e=document.getElementById('ev-pv-'+id); if(e) e.innerHTML=badge(evPvString(s,pv)); } }
function setPvF(k,v){ pvData().funk[k]=v; save(); render(); }
function addPvS(){ const pv=pvData(); const last=pv.stringi[pv.stringi.length-1]; pv.stringi.push({id:uid(), nazwa:'String '+(pv.stringi.length+1), n:last?last.n:'', pol:'', voc:'', isc:'', isoMet:last?last.isoMet:'', uIso:'', isoP:'', isoM:'', isoZw:''}); save(); render(); }
function dupPvS(id){ const pv=pvData(); const s=pv.stringi.find(x=>x.id===id); const c={...s, id:uid(), nazwa:'String '+(pv.stringi.length+1), pol:'', voc:'', isc:'', isoP:'', isoM:'', isoZw:''}; pv.stringi.splice(pv.stringi.indexOf(s)+1,0,c); save(); render(); }
function delPvS(id){ confirmBox('Usunąć string wraz z wynikami?',`doDelPvS('${id}')`); }
function doDelPvS(id){ const pv=pvData(); pv.stringi=pv.stringi.filter(x=>x.id!==id); save(); render(); }
function ocrPv(id,k,u){ ocrDialog(u, v=>{ setPvS(id,k,v,true); }); }

/* --- szablon protokołu PV --- */
function pvProtocol(){
  const p=newProtocol();
  p.szablon='pv';
  const pv=pvData(p); pv.on=true;
  pv.stringi=[1,2].map(i=>({id:uid(), nazwa:'String '+i, n:'', pol:'', voc:'', isc:'', isoMet:'', uIso:'', isoP:'', isoM:'', isoZw:''}));
  p.obwody=[{id:uid(), rozdz:'RG', sym:'FPV', nazwa:'Falownik PV – obwód AC', typ:'3f', zab:{char:'B',In:'16'}, rcd:'', izo:{}, cig:'', zs:'', photos:[], opis:'', pkt:[]}];
  p.wyr=[{id:uid(), nazwa:'Konstrukcja PV – połączenie wyrównawcze', r:'', lim:''}];
  return p;
}

/* --- protokół (PDF / Word) --- */
function pvModel(p,B,H,Pp,T,val,ev){
  if(!pvOn(p)) return;
  const pv=pvData(p);
  H('Badanie strony DC instalacji fotowoltaicznej');
  Pp(`Wg PN-EN 62446-1. Moduły: ${pv.modul||'–'}; Voc STC ${val(pv.vocStc)} V; Isc STC ${val(pv.iscStc)} A${pv.beta?'; β Voc '+pv.beta+' %/°C':''}. Falownik: ${pv.falownik||'–'}${pv.moc?'; moc instalacji '+pv.moc+' kWp':''}. Warunki pomiaru: nasłonecznienie ${val(pv.g)} W/m², temperatura modułów ${val(pv.tmod)} °C. Dopuszczalna różnica od wartości oczekiwanej: Voc ±${pv.tolVoc||5}%, Isc ±${pv.tolIsc||10}%.`,{small:true});
  if(pv.stringi.length) T(['Lp.','String','Moduły','Bieg.','Voc [V]','Voc ocz. [V]','Isc [A]','Isc ocz. [A]','U izol. [V]','R izol. [MΩ]','Ocena'], pv.stringi.map((s,i)=>{
    const vexp=pvVocExp(s,pv), iexp=pvIscExp(s,pv), c=PV_ISO[pvIsoSel(s,pv)];
    const iso = s.isoMet==='zw' ? '(+−)–PE: '+val(s.isoZw) : '(+)–PE: '+val(s.isoP)+'\n(−)–PE: '+val(s.isoM);
    return [String(i+1), s.nazwa, val(s.n), s.pol==='tak'?'popr.':s.pol==='nie'?{text:'błędna',neg:true}:'–', val(s.voc), vexp?fmt(vexp,0):'–', val(s.isc), iexp?fmt(iexp,2):'–', String(c.u), iso, ev(evPvString(s,pv))]; }), {wide:true, nameCol:1});
  Pp('Rezystancja izolacji wg PN-EN 62446-1: napięcie systemu < 120 V – próba 250 V, ≥ 0,5 MΩ; 120–500 V – 500 V, ≥ 1 MΩ; > 500 V – 1000 V, ≥ 1 MΩ.',{small:true});
  Pp('Próby funkcjonalne:',{bold:true});
  T(['Lp.','Próba','Wynik'], PV_FUNK.map((f,i)=>{ const v=pv.funk[f.k]; return [String(i+1), f.t, v==='tak'?'pozytywny':v==='nie'?{text:'negatywny',neg:true}:v==='nd'?'nie dotyczy':'–']; }), {nameCol:1});
}
