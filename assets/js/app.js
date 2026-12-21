const clock = document.querySelector("#clock");
const updateClock = () => {
  if (clock) clock.textContent = new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).format(new Date());
};
updateClock();
window.setInterval(updateClock, 1000);

const views = {
  workspace: { title: "Leitstellenarbeitsplatz", eyebrow: "DISPOSITION", tag: "ÜBERSICHT" },
  incidents: { title: "Einsatzübersicht", eyebrow: "EINSATZMANAGEMENT", tag: "EINSÄTZE" },
  phone: { title: "Telefonanlage", eyebrow: "KOMMUNIKATION", tag: "NOTRUF 112" },
  radio: { title: "Funk und Kommunikation", eyebrow: "KOMMUNIKATION", tag: "DIGITALFUNK" },
  vehicles: { title: "Fahrzeugverwaltung", eyebrow: "RESSOURCEN", tag: "FAHRZEUGE" },
  stations: { title: "Wachenverwaltung", eyebrow: "RESSOURCEN", tag: "STANDORTE" },
  map: { title: "Kartenübersicht", eyebrow: "LAGEBILD", tag: "AMMERLAND" },
  archive: { title: "Einsatzarchiv", eyebrow: "DOKUMENTATION", tag: "ARCHIV" },
  settings: { title: "Einstellungen", eyebrow: "SYSTEM", tag: "KONFIGURATION" }
};

const moduleDescriptions = {
  incidents: ["Laufende Einsätze", "Hier werden angelegte Einsätze, Prioritäten und Bearbeitungsstände zusammengeführt."],
  phone: ["Anrufannahme", "Die simulierte Notruf- und Telefonanlage mit Warteschlange und Gesprächsführung wird hier eingerichtet."],
  radio: ["Funkbetrieb", "Funkgruppen, Sprechwünsche, Statusmeldungen und Rückmeldungen werden hier gebündelt."],
  vehicles: ["Einsatzmittel", "Fahrzeuge, Organisationen, Besatzungen und Verfügbarkeiten werden hier verwaltet."],
  stations: ["Standorte", "Wachen und weitere Standorte im Landkreis Ammerland werden hier erfasst."],
  map: ["Lagekarte", "Die Karte wird später Wachen, Einsatzorte, Fahrzeuge und Lageinformationen darstellen."],
  archive: ["Dokumentation", "Abgeschlossene Einsätze und ihre chronologischen Protokolle werden hier abgelegt."],
  settings: ["Simulation konfigurieren", "Hier folgen Einstellungen für Schichtbetrieb, Organisationen und Simulationsabläufe."]
};

const main = document.querySelector("#app-main");
const navButtons = [...document.querySelectorAll(".nav-item")];

function panel(title, content, extraClass = "") {
  return `<article class="panel ${extraClass}">
    <header class="panel-heading"><h2>${title}</h2></header>
    ${content}
  </article>`;
}

function renderWorkspace() {
  return `<section class="workspace-grid">
    ${panel("Aktuelle Einsätze", '<div class="empty-state"><span class="empty-symbol">—</span><strong>Keine laufenden Einsätze</strong><span>Neue Einsätze erscheinen nach der Notrufannahme in dieser Übersicht.</span></div>', "incidents-panel")}
    ${panel("Fahrzeugübersicht", '<div class="empty-state"><span class="empty-symbol">—</span><strong>Noch keine Einsatzmittel angelegt</strong><span>Fahrzeuge werden im Modul „Fahrzeuge“ eingerichtet.</span></div>', "vehicles-panel")}
    ${panel("Kartenübersicht", '<div class="map-placeholder"><div class="map-grid"></div><div class="map-label">Kartenmodul wird eingerichtet</div></div>', "map-panel")}
    ${panel("Telefon", '<div class="empty-state compact-empty"><strong>Keine eingehenden Anrufe</strong><span>Die simulierte Telefonanlage ist noch nicht aktiviert.</span></div>', "phone-panel")}
    ${panel("Funk / Meldungen", '<div class="empty-state compact-empty"><strong>Keine neuen Meldungen</strong><span>Funkmeldungen werden hier chronologisch angezeigt.</span></div>', "radio-panel")}
  </section>`;
}

function renderModule(view) {
  const [title, description] = moduleDescriptions[view];
  return `<section class="module-layout">
    ${panel(title, `<div class="module-intro"><div class="module-icon">${views[view].tag.slice(0,2)}</div><div><h3>${title}</h3><p>${description}</p></div></div><div class="module-notice"><span class="notice-mark">i</span><span>Dieses Modul befindet sich im Aufbau. Funktionen werden schrittweise ergänzt.</span></div>`)}
  </section>`;
}

function showView(view) {
  const config = views[view] || views.workspace;
  main.innerHTML = `<section class="view-heading">
    <div><p class="eyebrow">${config.eyebrow}</p><h1>${config.title}</h1></div>
    <div class="shift-chip"><span class="status-dot"></span> SIMULATION · BEREIT</div>
  </section>${view === "workspace" ? renderWorkspace() : renderModule(view)}`;
  navButtons.forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

navButtons.forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
showView("workspace");
