const clock = document.querySelector("#clock");
const updateClock = () => {
  if (clock) clock.textContent = new Intl.DateTimeFormat("de-DE", {hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date());
};
updateClock();
window.setInterval(updateClock, 1000);

const main = document.querySelector("#app-main");
const navButtons = [...document.querySelectorAll(".nav-item")];
const STATUS_KEY = "ils-ammerland-simulation-status-v1";
const STATUS_LABELS = {
  "1":"1 · Frei über Funk",
  "2":"2 · Frei auf Wache",
  "3":"3 · Einsatz übernommen",
  "4":"4 · Am Einsatzort",
  "5":"5 · Sprechwunsch",
  "6":"6 · Nicht einsatzbereit"
};
const views = {
  workspace:{title:"Leitstellenarbeitsplatz",eyebrow:"DISPOSITION"},
  incidents:{title:"Einsatzübersicht",eyebrow:"EINSATZMANAGEMENT"},
  phone:{title:"Telefonanlage",eyebrow:"KOMMUNIKATION"},
  radio:{title:"Funk und Kommunikation",eyebrow:"KOMMUNIKATION"},
  vehicles:{title:"Fahrzeugübersicht",eyebrow:"RESSOURCEN"},
  stations:{title:"Wachenverzeichnis",eyebrow:"RESSOURCEN"},
  map:{title:"Kartenübersicht",eyebrow:"LAGEBILD"},
  archive:{title:"Einsatzarchiv",eyebrow:"DOKUMENTATION"},
  settings:{title:"Einstellungen",eyebrow:"SYSTEM"}
};
const descriptions = {
  incidents:["Laufende Einsätze","Einsatzstellen anlegen, verwalten und auf der Lagekarte darstellen."],
  phone:["Anrufannahme","Die simulierte Notruf- und Telefonanlage mit Warteschlange und Gesprächsführung folgt."],
  radio:["Funkbetrieb","Funkgruppen, Sprechwünsche, Statusmeldungen und Rückmeldungen werden hier gebündelt."],
  map:["Lagekarte","Die Karte wird Wachen, Einsatzorte, Fahrzeuge und Lageinformationen darstellen."],
  archive:["Dokumentation","Abgeschlossene Einsätze und chronologische Protokolle werden hier abgelegt."],
  settings:["Simulation konfigurieren","Hier folgen Einstellungen für Schichtbetrieb und Simulationsabläufe."]
};
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let masterData = null;
let simulationStatuses = {};
let currentView = "workspace";
let vehicleFilters = { search: "", municipality: "Alle", station: "Alle" };
let stationMap = null;
let stationMapMarkers = [];
const GEO_CACHE_KEY = "ils-ammerland-geocode-cache-v1";
const INCIDENT_KEY = "ils-ammerland-incidents-v1";
let incidents = [];
try { const saved=JSON.parse(localStorage.getItem(INCIDENT_KEY)||"[]"); if(Array.isArray(saved)) incidents=saved; } catch {}

try {
  const saved = JSON.parse(localStorage.getItem(STATUS_KEY) || "{}");
  if (saved && typeof saved === "object" && !Array.isArray(saved)) simulationStatuses = saved;
} catch {}

function getStatus(vehicle) {
  return simulationStatuses[vehicle.id] || vehicle.initialStatus || "2";
}
function setStatus(vehicleId,status) {
  simulationStatuses[vehicleId] = status;
  localStorage.setItem(STATUS_KEY,JSON.stringify(simulationStatuses));
}
function panel(title,content,cls="") {
  return `<article class="panel ${cls}"><header class="panel-heading"><h2>${title}</h2></header>${content}</article>`;
}
function empty(title,detail) {
  return `<div class="empty-state"><span class="empty-symbol">—</span><strong>${title}</strong><span>${detail}</span></div>`;
}
function statusSelect(vehicle) {
  const status=getStatus(vehicle);
  return `<select class="inline-status status-${esc(status)}" data-action="status" data-id="${esc(vehicle.id)}" aria-label="Simulationsstatus für ${esc(vehicle.callsign || vehicle.type)}">${Object.entries(STATUS_LABELS).map(([key,label])=>`<option value="${key}" ${status===key?"selected":""}>${label}</option>`).join("")}</select>`;
}
function vehicleRows(list) {
  if (!list.length) return empty("Keine Fahrzeuge hinterlegt","Für diese Wache liegen derzeit keine Fahrzeugdatensätze vor.");
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Funkrufname</th><th>Fahrzeug / Gerät</th><th>Art</th><th>Simulationsstatus</th></tr></thead><tbody>${list.map(v=>`<tr><td class="primary-cell">${esc(v.callsign || "—")}</td><td>${esc(v.type)}${v.notes?`<small class="table-note">${esc(v.notes)}</small>`:""}</td><td>${esc(v.assetType==="vehicle"?"Fahrzeug":v.assetType==="boat"?"Boot":v.assetType==="container"?"Abrollbehälter":"Anhänger")}</td><td>${statusSelect(v)}</td></tr>`).join("")}</tbody></table></div>`;
}
function persistIncidents(){localStorage.setItem(INCIDENT_KEY,JSON.stringify(incidents));}
function incidentPriorityLabel(value){return value==="1"?"Priorität 1":value==="2"?"Priorität 2":"Priorität 3";}
function renderIncidents(){
  const active=incidents.filter(i=>i.state==="active");
  const closed=incidents.filter(i=>i.state==="closed");
  const rows=active.map(i=>`<article class="incident-card"><div class="incident-card-main"><div class="incident-card-top"><strong>${esc(i.number)} · ${esc(i.keyword)}</strong><span class="incident-priority priority-${esc(i.priority)}">${incidentPriorityLabel(i.priority)}</span></div><p>${esc(i.address)}</p>${i.notes?`<small>${esc(i.notes)}</small>`:""}<span class="incident-meta">${esc(i.createdAt)} · ${esc(i.type)}</span></div><div class="incident-actions"><button class="secondary-button" data-action="close-incident" data-id="${esc(i.id)}">Abschließen</button><button class="text-button danger-text" data-action="delete-incident" data-id="${esc(i.id)}">Löschen</button></div></article>`).join("");
  return `<section class="management-layout"><div class="section-toolbar"><div><h2>Einsatzstellen verwalten</h2><p>${active.length} laufende Einsätze · ${closed.length} abgeschlossene Einsätze</p></div></div><form id="incident-form" class="incident-form"><div class="incident-form-grid"><label>Stichwort<input name="keyword" required maxlength="80" placeholder="z. B. Gebäudebrand"></label><label>Einsatzort / Adresse<input name="address" required maxlength="180" placeholder="Straße, Hausnummer, Ort"></label><label>Einsatzart<select name="type"><option>Brandeinsatz</option><option>Hilfeleistung</option><option>Technische Hilfeleistung</option><option>Sonstiger Einsatz</option></select></label><label>Priorität<select name="priority"><option value="1">Priorität 1 – dringend</option><option value="2" selected>Priorität 2 – normal</option><option value="3">Priorität 3 – niedrig</option></select></label><label class="incident-wide">Bemerkung<textarea name="notes" rows="2" maxlength="500" placeholder="Zusätzliche Lageinformationen (optional)"></textarea></label></div><div class="incident-form-footer"><span>Der Einsatz wird lokal in dieser Simulation gespeichert.</span><button class="primary-button" type="submit">Einsatzstelle anlegen</button></div></form><div class="incident-list-heading"><h2>Laufende Einsätze</h2><span>${active.length}</span></div>${rows||empty("Keine laufenden Einsätze","Über das Formular kann eine neue Einsatzstelle angelegt werden.")}${closed.length?`<details class="closed-incidents"><summary>Abgeschlossene Einsätze (${closed.length})</summary>${closed.map(i=>`<div class="closed-incident"><strong>${esc(i.number)} · ${esc(i.keyword)}</strong><span>${esc(i.address)}</span><button class="text-button danger-text" data-action="delete-incident" data-id="${esc(i.id)}">Löschen</button></div>`).join("")}</details>`:""}</section>`;
}
function renderWorkspace() {
  const vehicles=masterData.vehicles.filter(v=>v.assetType==="vehicle");
  const ready=vehicles.filter(v=>["1","2"].includes(getStatus(v))).length;
  const stationCount=masterData.stations.length;
  const assets=masterData.vehicles.length;
  const compact=vehicles.slice(0,7).map(v=>`<div class="compact-row"><strong>${esc(v.callsign)}</strong><span>${esc(v.type)}</span><b class="status-pill status-${esc(getStatus(v))}">S ${esc(getStatus(v))}</b></div>`).join("");
  return `<section class="summary-strip"><span><strong>${stationCount}</strong> Wachen / Standorte</span><span><strong>${vehicles.length}</strong> Fahrzeuge</span><span><strong>${ready}</strong> derzeit frei</span><span><strong>${assets-vehicles.length}</strong> Sondermittel / Anhänger</span></section>
  <section class="workspace-grid">
    ${panel("Aktuelle Einsätze",empty("Keine laufenden Einsätze","Neue Einsätze erscheinen nach der Notrufannahme in dieser Übersicht."),"incidents-panel")}
    ${panel("Fahrzeugübersicht",`<div class="compact-list">${compact}</div><p class="storage-note">Weitere Einsatzmittel im Fahrzeugverzeichnis.</p>`,"vehicles-panel")}
    ${panel("Kartenübersicht",`<div class="map-placeholder"><div class="map-grid"></div><div class="map-label">Kartenmodul wird eingerichtet</div></div><div class="map-footnote">${stationCount} hinterlegte Standorte im Landkreis</div>`,"map-panel")}
    ${panel("Telefon",empty("Keine eingehenden Anrufe","Die simulierte Telefonanlage ist noch nicht aktiviert."),"phone-panel")}
    ${panel("Funk / Meldungen",empty("Keine neuen Meldungen","Funkmeldungen werden hier chronologisch angezeigt."),"radio-panel")}
  </section>`;
}
function renderVehicles() {
  const municipalities=[...new Set(masterData.stations.map(s=>s.municipality))].sort((a,b)=>a.localeCompare(b,"de"));
  const stationOptions=masterData.stations.filter(s=>vehicleFilters.municipality==="Alle"||s.municipality===vehicleFilters.municipality).sort((a,b)=>a.name.localeCompare(b.name,"de"));
  const filteredStations=masterData.stations.filter(station=>
    (vehicleFilters.municipality==="Alle"||station.municipality===vehicleFilters.municipality)&&
    (vehicleFilters.station==="Alle"||station.id===vehicleFilters.station)
  );
  const query=vehicleFilters.search.trim().toLocaleLowerCase("de");
  const grouped=filteredStations.map(station=>{
    const list=masterData.vehicles.filter(v=>v.stationId===station.id&&
      (!query||[station.name,station.municipality,v.callsign,v.type,v.notes].filter(Boolean).join(" ").toLocaleLowerCase("de").includes(query)));
    if (!list.length) return "";
    return `<section class="panel station-vehicle-panel"><header class="panel-heading"><h2>${esc(station.name)}</h2><span class="subtle">${esc(station.municipality)}</span></header>${vehicleRows(list)}</section>`;
  }).join("");
  const count=filteredStations.reduce((sum,station)=>sum+masterData.vehicles.filter(v=>v.stationId===station.id&&(!query||[station.name,station.municipality,v.callsign,v.type,v.notes].filter(Boolean).join(" ").toLocaleLowerCase("de").includes(query))).length,0);
  return `<section class="management-layout"><div class="section-toolbar"><div><h2>Fester Fahrzeug- und Gerätestamm</h2><p>${count} angezeigte Datensätze · ${masterData.vehicles.length} insgesamt · ${masterData.stations.length} Wachen</p></div></div>
  <div class="vehicle-filterbar">
    <label class="vehicle-search-label">Suche<input id="vehicle-search" type="search" value="${esc(vehicleFilters.search)}" placeholder="Funkrufname, Fahrzeugtyp oder Wache …"></label>
    <label>Kommune<select id="vehicle-municipality"><option value="Alle">Alle Kommunen</option>${municipalities.map(m=>`<option value="${esc(m)}" ${vehicleFilters.municipality===m?"selected":""}>${esc(m)}</option>`).join("")}</select></label>
    <label>Wache<select id="vehicle-station"><option value="Alle">Alle Wachen</option>${stationOptions.map(s=>`<option value="${esc(s.id)}" ${vehicleFilters.station===s.id?"selected":""}>${esc(s.name)}</option>`).join("")}</select></label>
    <button class="secondary-button" type="button" data-action="reset-vehicle-filters">Zurücksetzen</button>
  </div>
  <div class="module-notice"><span class="notice-mark">i</span><span>Funkrufnamen, Fahrzeugtypen und Zuordnungen sind feste Stammdaten. Ausschließlich der Simulationsstatus kann hier verändert werden.</span></div>
  ${grouped||empty("Keine Treffer","Passe die Suche oder die Filter für Kommune und Wache an.")}</section>`;
}
function renderStations() {
  const municipalities=masterData.municipalities?.length
    ? masterData.municipalities
    : [...new Set(masterData.stations.map(s=>s.municipality))].sort((a,b)=>a.localeCompare(b,"de"));
  const totalVehicles=masterData.vehicles.filter(v=>v.assetType==="vehicle").length;
  const totalOther=masterData.vehicles.length-totalVehicles;
  const groups=municipalities.map((municipality,index)=>{
    const stations=masterData.stations.filter(s=>s.municipality===municipality).sort((a,b)=>a.name.localeCompare(b.name,"de"));
    const groupVehicles=masterData.vehicles.filter(v=>stations.some(s=>s.id===v.stationId));
    const vehicleCount=groupVehicles.filter(v=>v.assetType==="vehicle").length;
    const otherCount=groupVehicles.length-vehicleCount;
    const cards=stations.map(station=>{
      const assets=masterData.vehicles.filter(v=>v.stationId===station.id);
      const vehicles=assets.filter(v=>v.assetType==="vehicle");
      const other=assets.filter(v=>v.assetType!=="vehicle");
      const assetList=assets.length
        ? `<ul class="station-asset-list">${assets.map(v=>`<li><span class="asset-kind">${v.assetType==="vehicle"?"Fahrzeug":v.assetType==="boat"?"Boot":v.assetType==="container"?"Abrollbehälter":"Anhänger"}</span><strong>${esc(v.type)}</strong><span>${esc(v.callsign||"Funkrufname offen")}</span></li>`).join("")}</ul>`
        : `<p class="station-no-assets">Derzeit keine Fahrzeuge oder Einsatzmittel zugeordnet.</p>`;
      return `<article class="station-detail"><div class="station-detail-head"><div><h3>${esc(station.name)}</h3><p class="station-address">${esc(station.address||"Adresse noch nicht hinterlegt")}</p></div><div class="station-counts"><span><strong>${vehicles.length}</strong> Fahrzeuge</span><span><strong>${other.length}</strong> weitere Mittel</span></div></div>${assetList}${station.notes?`<p class="station-note">${esc(station.notes)}</p>`:""}</article>`;
    }).join("");
    return `<details class="municipality-group" ${index===0?"open":""}><summary><span class="municipality-name">${esc(municipality)}</span><span class="municipality-meta">${stations.length} Wachen · ${vehicleCount} Fahrzeuge · ${otherCount} weitere Mittel</span><span class="municipality-chevron">⌄</span></summary><div class="municipality-stations">${cards||empty("Keine Wachen hinterlegt","Für diese Kommune sind noch keine Standorte erfasst.")}</div></details>`;
  }).join("");
  return `<section class="management-layout"><div class="section-toolbar"><div><h2>Standorte im Landkreis Ammerland</h2><p>${masterData.stations.length} Ortsfeuerwehren in sechs Kommunen · feste Stammdaten</p></div></div>
  <div class="station-overview-strip"><div><strong>${masterData.stations.length}</strong><span>Wachen / Standorte</span></div><div><strong>${totalVehicles}</strong><span>Fahrzeuge</span></div><div><strong>${totalOther}</strong><span>Weitere Einsatzmittel</span></div></div>
  <div class="module-notice"><span class="notice-mark">i</span><span>Die Wachen und ihre Zuordnungen sind feste Stammdaten. Die Gruppen lassen sich aufklappen. Nicht bestätigte Adressen oder Funkrufnamen werden ausdrücklich als offen angezeigt.</span></div>
  <div class="municipality-list">${groups}</div><p class="storage-note">Fahrzeug- und Einsatzmittelzahlen beziehen sich auf die in ILS Ammerland hinterlegten Datensätze.</p></section>`;
}
function renderMap() {
  const withAddress=masterData.stations.filter(s=>s.address);
  const withoutAddress=masterData.stations.length-withAddress.length;
  const municipalities=masterData.municipalities||[...new Set(masterData.stations.map(s=>s.municipality))];
  return `<section class="management-layout map-management">
    <div class="section-toolbar"><div><h2>Wachenstandorte im Landkreis Ammerland</h2><p>${masterData.stations.length} Wachen · ${withAddress.length} mit hinterlegter Adresse · ${withoutAddress} Adressen noch offen</p></div></div>
    <div class="map-filterbar"><label>Kommune<select id="map-municipality"><option value="Alle">Alle Kommunen</option>${municipalities.map(m=>`<option value="${esc(m)}">${esc(m)}</option>`).join("")}</select></label><span id="map-progress" role="status">Karte wird vorbereitet …</span></div>
    <div id="station-map" class="station-map" role="application" aria-label="Karte der Feuerwehrstandorte im Landkreis Ammerland"></div>
    <div class="map-legend"><span><i class="map-legend-dot"></i> Feuerwehrstandort</span><span>OpenStreetMap · Kartendaten © OpenStreetMap-Mitwirkende</span></div>
    <div class="module-notice"><span class="notice-mark">i</span><span>Es werden nur Standorte mit hinterlegter Adresse kartiert. Fehlende Adressen werden nicht geschätzt. Die Koordinaten werden beim ersten Aufruf über den Geodienst ermittelt und lokal zwischengespeichert.</span></div>
    <div class="map-unlocated"><strong>${withoutAddress} Standorte noch ohne Kartenposition</strong><p>Für diese Wachen ist in den Stammdaten noch keine bestätigte Adresse hinterlegt. Sie erscheinen deshalb vorerst nicht als Kartenmarker.</p><div class="map-unlocated-list">${masterData.stations.filter(s=>!s.address).map(s=>`<span>${esc(s.name)}</span>`).join("")}</div></div>
  </section>`;
}
async function initializeStationMap() {
  const element=document.querySelector("#station-map");
  if(!element) return;
  const progress=document.querySelector("#map-progress");
  if(typeof L==="undefined"){
    progress.textContent="Kartenbibliothek konnte nicht geladen werden. Bitte Internetverbindung prüfen.";
    return;
  }
  if(stationMap){stationMap.remove();stationMap=null;}
  stationMap=L.map(element,{scrollWheelZoom:true}).setView([53.25,8.0],10);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,
    attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-Mitwirkende</a>'
  }).addTo(stationMap);
  stationMapMarkers=[];
  let cache={};
  try{cache=JSON.parse(localStorage.getItem(GEO_CACHE_KEY)||"{}");}catch{}
  const stations=masterData.stations.filter(s=>s.address);
  let located=0;
  for(let i=0;i<stations.length;i++){
    const station=stations[i];
    let point=cache[station.id];
    if(!point){
      try{
        const query=encodeURIComponent(`${station.address}, Landkreis Ammerland, Niedersachsen, Deutschland`);
        const response=await fetch(`https://photon.komoot.io/api/?q=${query}&limit=1&lat=53.25&lon=8.0`);
        if(!response.ok) throw new Error("Geocoding nicht verfügbar");
        const result=await response.json();
        const feature=result.features?.[0];
        if(feature){
          point={lat:feature.geometry.coordinates[1],lon:feature.geometry.coordinates[0]};
          cache[station.id]=point;
          localStorage.setItem(GEO_CACHE_KEY,JSON.stringify(cache));
        }
      }catch(error){/* Einzelne Standorte können später erneut geladen werden. */}
    }
    if(point&&Number.isFinite(point.lat)&&Number.isFinite(point.lon)){
      const vehicles=masterData.vehicles.filter(v=>v.stationId===station.id);
      const vehicleCount=vehicles.filter(v=>v.assetType==="vehicle").length;
      const marker=L.marker([point.lat,point.lon]).bindPopup(
        `<div class="map-popup"><strong>${esc(station.name)}</strong><span>${esc(station.municipality)}</span><p>${esc(station.address)}</p><b>${vehicleCount} Fahrzeuge · ${vehicles.length-vehicleCount} weitere Mittel</b></div>`
      ).addTo(stationMap);
      stationMapMarkers.push({marker,municipality:station.municipality,station});
      located++;
    }
    progress.textContent=`Standorte werden geladen: ${i+1} von ${stations.length} geprüft · ${located} auf der Karte`;
  }
  for(const incident of incidents.filter(item=>item.state==="active")){
    try{
      const query=encodeURIComponent(`${incident.address}, Landkreis Ammerland, Niedersachsen, Deutschland`);
      const response=await fetch(`https://photon.komoot.io/api/?q=${query}&limit=1&lat=53.25&lon=8.0`);
      if(!response.ok) continue;
      const result=await response.json();const feature=result.features?.[0];if(!feature)continue;
      const point=feature.geometry.coordinates;
      const icon=L.divIcon({className:"incident-map-icon",html:"<span></span>",iconSize:[18,18],iconAnchor:[9,9]});
      const marker=L.marker([point[1],point[0]],{icon}).bindPopup(`<div class="map-popup"><strong>${esc(incident.number)} · ${esc(incident.keyword)}</strong><span>${incidentPriorityLabel(incident.priority)}</span><p>${esc(incident.address)}</p><b>${esc(incident.type)}</b></div>`).addTo(stationMap);
      stationMapMarkers.push({marker,municipality:"Einsatz",station:null});
    }catch(error){/* Einsatzort bleibt in der Einsatzliste sichtbar. */}
  }
  const bounds=stationMapMarkers.map(item=>item.marker.getLatLng());
  if(bounds.length>1) stationMap.fitBounds(L.latLngBounds(bounds).pad(0.12));
  else if(bounds.length===1) stationMap.setView(bounds[0],13);
  progress.textContent=`${located} von ${stations.length} adressierten Standorten kartiert`;
  document.querySelector("#map-municipality")?.addEventListener("change",event=>{
    const value=event.target.value;
    const visible=[];
    stationMapMarkers.forEach(item=>{
      const show=item.municipality==="Einsatz"||value==="Alle"||item.municipality===value;
      if(show){if(!stationMap.hasLayer(item.marker)) item.marker.addTo(stationMap);visible.push(item.marker.getLatLng());}
      else if(stationMap.hasLayer(item.marker)) stationMap.removeLayer(item.marker);
    });
    if(visible.length>1) stationMap.fitBounds(L.latLngBounds(visible).pad(0.15));
    else if(visible.length===1) stationMap.setView(visible[0],13);
    else stationMap.setView([53.25,8.0],10);
  });
  setTimeout(()=>stationMap?.invalidateSize(),100);
}
function renderModule(view) {
  const [title,description]=descriptions[view];
  return `<section class="module-layout">${panel(title,`<div class="module-intro"><div class="module-icon">${view.slice(0,2).toUpperCase()}</div><div><h3>${title}</h3><p>${description}</p></div></div><div class="module-notice"><span class="notice-mark">i</span><span>Dieses Modul befindet sich im Aufbau. Funktionen werden schrittweise ergänzt.</span></div>`)}</section>`;
}
function showView(view) {
  currentView=views[view]?view:"workspace";
  const config=views[currentView];
  main.innerHTML=`<section class="view-heading"><div><p class="eyebrow">${config.eyebrow}</p><h1>${config.title}</h1></div><div class="shift-chip"><span class="status-dot"></span> SIMULATION · BEREIT</div></section>${currentView==="workspace"?renderWorkspace():currentView==="incidents"?renderIncidents():currentView==="vehicles"?renderVehicles():currentView==="stations"?renderStations():currentView==="map"?renderMap():renderModule(currentView)}`;
  if(currentView==="map") initializeStationMap();
  navButtons.forEach(button=>{const active=button.dataset.view===currentView;button.classList.toggle("active",active);if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");});
}
main.addEventListener("submit",event=>{
  if(event.target.id!=="incident-form") return;
  event.preventDefault();
  const data=new FormData(event.target);
  const next=incidents.length?Math.max(...incidents.map(i=>Number(String(i.number).replace(/\\D/g,""))||0))+1:1;
  incidents.unshift({id:`incident-${Date.now()}`,number:`E${String(next).padStart(3,"0")}`,keyword:String(data.get("keyword")||"").trim(),address:String(data.get("address")||"").trim(),type:String(data.get("type")||"Sonstiger Einsatz"),priority:String(data.get("priority")||"2"),notes:String(data.get("notes")||"").trim(),state:"active",createdAt:new Intl.DateTimeFormat("de-DE",{dateStyle:"short",timeStyle:"short"}).format(new Date())});
  persistIncidents();showView("incidents");
});
main.addEventListener("click",event=>{
  const button=event.target.closest("[data-action]");if(!button)return;
  const id=button.dataset.id;
  if(button.dataset.action==="close-incident"){const item=incidents.find(i=>i.id===id);if(item)item.state="closed";}
  else if(button.dataset.action==="delete-incident"){incidents=incidents.filter(i=>i.id!==id);}
  else return;
  persistIncidents();showView(currentView);
});
main.addEventListener("change",event=>{
  const target=event.target;
  if(target.dataset.action==="status"){
    setStatus(target.dataset.id,target.value);
    showView(currentView);
  }
});
navButtons.forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));

async function init() {
  try {
    const response=await fetch("./data/master-data.json");
    if(!response.ok) throw new Error(`HTTP ${response.status}`);
    masterData=await response.json();
    showView("workspace");
  } catch(error) {
    main.innerHTML=`<section class="view-heading"><div><p class="eyebrow">SYSTEM</p><h1>Stammdaten konnten nicht geladen werden</h1></div></section><section class="panel"><p>Die feste Fahrzeug- und Wachenliste ist momentan nicht verfügbar. Bitte Seite neu laden.</p><small>${esc(error.message)}</small></section>`;
  }
}
init();
