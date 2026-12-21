const clock = document.querySelector("#clock");
const updateClock = () => {
  if (clock) clock.textContent = new Intl.DateTimeFormat("de-DE", {hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date());
};
updateClock();
window.setInterval(updateClock, 1000);

const STORE = { vehicles: "ils-ammerland-vehicles-v1", stations: "ils-ammerland-stations-v1" };
const load = key => { try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } };
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let vehicles = load(STORE.vehicles);
let stations = load(STORE.stations);
let currentView = "workspace";

const views = {
  workspace: {title:"Leitstellenarbeitsplatz",eyebrow:"DISPOSITION"},
  incidents: {title:"Einsatzübersicht",eyebrow:"EINSATZMANAGEMENT"},
  phone: {title:"Telefonanlage",eyebrow:"KOMMUNIKATION"},
  radio: {title:"Funk und Kommunikation",eyebrow:"KOMMUNIKATION"},
  vehicles: {title:"Fahrzeugverwaltung",eyebrow:"RESSOURCEN"},
  stations: {title:"Wachenverwaltung",eyebrow:"RESSOURCEN"},
  map: {title:"Kartenübersicht",eyebrow:"LAGEBILD"},
  archive: {title:"Einsatzarchiv",eyebrow:"DOKUMENTATION"},
  settings: {title:"Einstellungen",eyebrow:"SYSTEM"}
};
const descriptions = {
  incidents:["Laufende Einsätze","Einsätze, Prioritäten und Bearbeitungsstände werden hier zusammengeführt."],
  phone:["Anrufannahme","Die simulierte Notruf- und Telefonanlage mit Warteschlange und Gesprächsführung folgt."],
  radio:["Funkbetrieb","Funkgruppen, Sprechwünsche, Statusmeldungen und Rückmeldungen werden hier gebündelt."],
  map:["Lagekarte","Die Karte wird Wachen, Einsatzorte, Fahrzeuge und Lageinformationen darstellen."],
  archive:["Dokumentation","Abgeschlossene Einsätze und chronologische Protokolle werden hier abgelegt."],
  settings:["Simulation konfigurieren","Hier folgen Einstellungen für Schichtbetrieb, Organisationen und Simulationsabläufe."]
};
const main = document.querySelector("#app-main");
const navButtons = [...document.querySelectorAll(".nav-item")];
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function panel(title, content, cls="") {
  return `<article class="panel ${cls}"><header class="panel-heading"><h2>${title}</h2></header>${content}</article>`;
}
function empty(title, detail) {
  return `<div class="empty-state"><span class="empty-symbol">—</span><strong>${title}</strong><span>${detail}</span></div>`;
}
function renderWorkspace() {
  const available = vehicles.filter(v => v.status === "2").length;
  const vehicleSummary = vehicles.length
    ? `<div class="summary-strip"><span><strong>${vehicles.length}</strong> Fahrzeuge</span><span><strong>${available}</strong> einsatzbereit</span></div><div class="compact-list">${vehicles.slice(0,5).map(v=>`<div class="compact-row"><strong>${esc(v.callsign)}</strong><span>${esc(v.type)}</span><b class="status-pill status-${esc(v.status)}">S ${esc(v.status)}</b></div>`).join("")}</div>`
    : empty("Noch keine Einsatzmittel angelegt","Fahrzeuge werden im Modul „Fahrzeuge“ eingerichtet.");
  const stationSummary = stations.length ? `${stations.length} Standorte erfasst` : "Noch keine Wachen hinterlegt";
  return `<section class="workspace-grid">
    ${panel("Aktuelle Einsätze",empty("Keine laufenden Einsätze","Neue Einsätze erscheinen nach der Notrufannahme in dieser Übersicht."),"incidents-panel")}
    ${panel("Fahrzeugübersicht",vehicleSummary,"vehicles-panel")}
    ${panel("Kartenübersicht",`<div class="map-placeholder"><div class="map-grid"></div><div class="map-label">Kartenmodul wird eingerichtet</div></div><div class="map-footnote">${stationSummary}</div>`,"map-panel")}
    ${panel("Telefon",empty("Keine eingehenden Anrufe","Die simulierte Telefonanlage ist noch nicht aktiviert."),"phone-panel")}
    ${panel("Funk / Meldungen",empty("Keine neuen Meldungen","Funkmeldungen werden hier chronologisch angezeigt."),"radio-panel")}
  </section>`;
}
function vehicleForm(vehicle={}) {
  const editing = Boolean(vehicle.id);
  return `<form class="data-form" id="vehicle-form" data-id="${esc(vehicle.id || "")}">
    <div class="form-grid">
      <label>Funkrufname<input name="callsign" required maxlength="40" placeholder="z. B. Florian ..." value="${esc(vehicle.callsign || "")}"></label>
      <label>Fahrzeugtyp<input name="type" required maxlength="60" placeholder="z. B. HLF 20" value="${esc(vehicle.type || "")}"></label>
      <label>Organisation<select name="organization" required><option value="">Bitte wählen</option>${["Feuerwehr","Rettungsdienst","THW","Wasserrettung","Katastrophenschutz","Sonstige"].map(x=>`<option ${vehicle.organization===x?"selected":""}>${x}</option>`).join("")}</select></label>
      <label>Wache<select name="stationId"><option value="">Keiner Wache zugeordnet</option>${stations.map(s=>`<option value="${esc(s.id)}" ${vehicle.stationId===s.id?"selected":""}>${esc(s.name)} · ${esc(s.municipality)}</option>`).join("")}</select></label>
      <label>Besatzung<input name="crew" maxlength="80" placeholder="z. B. 1/5" value="${esc(vehicle.crew || "")}"></label>
      <label>FMS-Status<select name="status">${[["1","1 · Frei über Funk"],["2","2 · Frei auf Wache"],["3","3 · Einsatz übernommen"],["4","4 · Am Einsatzort"],["5","5 · Sprechwunsch"],["6","6 · Nicht einsatzbereit"]].map(([v,l])=>`<option value="${v}" ${(vehicle.status || "2")===v?"selected":""}>${l}</option>`).join("")}</select></label>
    </div>
    <div class="form-actions"><button class="primary-button" type="submit">${editing?"Änderungen speichern":"Fahrzeug anlegen"}</button><button class="secondary-button" type="button" data-action="cancel-vehicle">Abbrechen</button></div>
  </form>`;
}
function renderVehicles() {
  const rows = vehicles.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Funkrufname</th><th>Fahrzeugtyp</th><th>Organisation</th><th>Wache</th><th>Besatzung</th><th>Status</th><th></th></tr></thead><tbody>${vehicles.map(v=>{
    const station=stations.find(s=>s.id===v.stationId);
    return `<tr><td class="primary-cell">${esc(v.callsign)}</td><td>${esc(v.type)}</td><td>${esc(v.organization)}</td><td>${station?esc(station.name):"—"}</td><td>${esc(v.crew || "—")}</td><td><select class="inline-status status-${esc(v.status)}" data-action="vehicle-status" data-id="${esc(v.id)}" aria-label="Status für ${esc(v.callsign)}">${[["1","1 · Frei über Funk"],["2","2 · Frei Wache"],["3","3 · Übernommen"],["4","4 · Einsatzort"],["5","5 · Sprechwunsch"],["6","6 · Nicht einsatzbereit"]].map(([x,l])=>`<option value="${x}" ${v.status===x?"selected":""}>${l}</option>`).join("")}</select></td><td class="row-actions"><button class="text-button" data-action="edit-vehicle" data-id="${esc(v.id)}">Bearbeiten</button><button class="text-button danger-text" data-action="delete-vehicle" data-id="${esc(v.id)}">Löschen</button></td></tr>`;
  }).join("")}</tbody></table></div>` : empty("Noch keine Fahrzeuge vorhanden","Lege das erste Einsatzmittel über „Fahrzeug anlegen“ an.");
  return `<section class="management-layout"><div class="section-toolbar"><div><h2>Erfasste Einsatzmittel</h2><p>${vehicles.length} Fahrzeuge · lokale Speicherung auf diesem Gerät</p></div><button class="primary-button" data-action="new-vehicle">+ Fahrzeug anlegen</button></div><div id="vehicle-form-host"></div>${panel("Fahrzeugbestand",rows)}<p class="storage-note">Hinweis: Die Daten werden vorerst nur in diesem Browser gespeichert. Eine zentrale Synchronisierung über Supabase folgt später.</p></section>`;
}
function stationForm(station={}) {
  const editing=Boolean(station.id);
  return `<form class="data-form" id="station-form" data-id="${esc(station.id || "")}"><div class="form-grid">
    <label>Bezeichnung der Wache<input name="name" required maxlength="70" placeholder="z. B. Feuerwehrhaus ..." value="${esc(station.name || "")}"></label>
    <label>Kommune<select name="municipality" required><option value="">Bitte wählen</option>${["Apen","Bad Zwischenahn","Edewecht","Rastede","Westerstede","Wiefelstede"].map(x=>`<option ${station.municipality===x?"selected":""}>${x}</option>`).join("")}</select></label>
    <label class="wide-field">Adresse<input name="address" maxlength="120" placeholder="Straße, Hausnummer, PLZ, Ort" value="${esc(station.address || "")}"></label>
  </div><div class="form-actions"><button class="primary-button" type="submit">${editing?"Änderungen speichern":"Wache anlegen"}</button><button class="secondary-button" type="button" data-action="cancel-station">Abbrechen</button></div></form>`;
}
function renderStations() {
  const rows=stations.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Wache</th><th>Kommune</th><th>Adresse</th><th>Fahrzeuge</th><th></th></tr></thead><tbody>${stations.map(s=>`<tr><td class="primary-cell">${esc(s.name)}</td><td>${esc(s.municipality)}</td><td>${esc(s.address || "—")}</td><td>${vehicles.filter(v=>v.stationId===s.id).length}</td><td class="row-actions"><button class="text-button" data-action="edit-station" data-id="${esc(s.id)}">Bearbeiten</button><button class="text-button danger-text" data-action="delete-station" data-id="${esc(s.id)}">Löschen</button></td></tr>`).join("")}</tbody></table></div>`:empty("Noch keine Wachen erfasst","Lege Wachen und Standorte der sechs Kommunen selbst an.");
  return `<section class="management-layout"><div class="section-toolbar"><div><h2>Standorte im Landkreis Ammerland</h2><p>${stations.length} Wachen erfasst · ${vehicles.filter(v=>v.stationId).length} zugeordnete Fahrzeuge</p></div><button class="primary-button" data-action="new-station">+ Wache anlegen</button></div><div id="station-form-host"></div>${panel("Wachenverzeichnis",rows)}<p class="storage-note">Es werden keine Wachen automatisch vorausgefüllt. So bleiben die hinterlegten Standorte überprüfbar und korrekt.</p></section>`;
}
function renderModule(view) {
  const [title,description]=descriptions[view];
  return `<section class="module-layout">${panel(title,`<div class="module-intro"><div class="module-icon">${view.slice(0,2).toUpperCase()}</div><div><h3>${title}</h3><p>${description}</p></div></div><div class="module-notice"><span class="notice-mark">i</span><span>Dieses Modul befindet sich im Aufbau. Funktionen werden schrittweise ergänzt.</span></div>`)}</section>`;
}
function showView(view) {
  currentView=views[view]?view:"workspace";
  const config=views[currentView];
  main.innerHTML=`<section class="view-heading"><div><p class="eyebrow">${config.eyebrow}</p><h1>${config.title}</h1></div><div class="shift-chip"><span class="status-dot"></span> SIMULATION · BEREIT</div></section>${currentView==="workspace"?renderWorkspace():currentView==="vehicles"?renderVehicles():currentView==="stations"?renderStations():renderModule(currentView)}`;
  navButtons.forEach(button=>{const active=button.dataset.view===currentView;button.classList.toggle("active",active);if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");});
}
function refresh(){showView(currentView);}
function openForm(hostId,html){const host=document.getElementById(hostId);if(host){host.innerHTML=html;host.scrollIntoView({behavior:"smooth",block:"nearest"});host.querySelector("input")?.focus();}}
main.addEventListener("submit",event=>{
  if(event.target.id!=="vehicle-form"&&event.target.id!=="station-form")return;
  event.preventDefault();
  const form=event.target;const data=Object.fromEntries(new FormData(form).entries());const id=form.dataset.id;
  if(form.id==="vehicle-form"){
    const record={...data,id:id||uid(),status:data.status||"2"};
    vehicles=id?vehicles.map(v=>v.id===id?record:v):[...vehicles,record];save(STORE.vehicles,vehicles);
  }else{
    const record={...data,id:id||uid()};
    stations=id?stations.map(s=>s.id===id?record:s):[...stations,record];save(STORE.stations,stations);
  }
  refresh();
});
main.addEventListener("change",event=>{
  const target=event.target;
  if(target.dataset.action==="vehicle-status"){
    vehicles=vehicles.map(v=>v.id===target.dataset.id?{...v,status:target.value}:v);save(STORE.vehicles,vehicles);refresh();
  }
});
main.addEventListener("click",event=>{
  const button=event.target.closest("[data-action]");if(!button)return;
  const {action,id}=button.dataset;
  if(action==="new-vehicle")openForm("vehicle-form-host",vehicleForm());
  if(action==="edit-vehicle"){const item=vehicles.find(v=>v.id===id);if(item)openForm("vehicle-form-host",vehicleForm(item));}
  if(action==="cancel-vehicle")document.getElementById("vehicle-form-host").innerHTML="";
  if(action==="delete-vehicle"&&confirm("Dieses Fahrzeug wirklich löschen?")){vehicles=vehicles.filter(v=>v.id!==id);save(STORE.vehicles,vehicles);refresh();}
  if(action==="new-station")openForm("station-form-host",stationForm());
  if(action==="edit-station"){const item=stations.find(s=>s.id===id);if(item)openForm("station-form-host",stationForm(item));}
  if(action==="cancel-station")document.getElementById("station-form-host").innerHTML="";
  if(action==="delete-station"){
    if(vehicles.some(v=>v.stationId===id)){alert("Diese Wache ist noch Fahrzeugen zugeordnet. Ordne die Fahrzeuge zuerst einer anderen Wache zu.");return;}
    if(confirm("Diese Wache wirklich löschen?")){stations=stations.filter(s=>s.id!==id);save(STORE.stations,stations);refresh();}
  }
});
navButtons.forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
showView("workspace");
