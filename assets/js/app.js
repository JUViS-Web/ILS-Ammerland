const clock = document.querySelector("#clock");
const updateClock = () => { if (clock) clock.textContent = new Intl.DateTimeFormat("de-DE",{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date()); };
updateClock();
setInterval(updateClock,1000);

const viewTitles = {
  workspace:"Leitstellenarbeitsplatz", incidents:"Einsatzübersicht", phone:"Telefonanlage",
  radio:"Funk und Kommunikation", vehicles:"Fahrzeugverwaltung", stations:"Wachenverwaltung",
  map:"Kartenübersicht", archive:"Einsatzarchiv", settings:"Einstellungen"
};
const main = document.querySelector("#app-main");
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
    const view = button.dataset.view;
    if (view === "workspace") {
      location.reload();
      return;
    }
    main.innerHTML = `<section class="view-heading"><div><p class="eyebrow">ILS AMMERLAND · DISPOSITION</p><h1>${viewTitles[view]}</h1></div><div class="shift-chip">MODUL IN VORBEREITUNG</div></section><section class="panel"><header class="panel-heading"><h2>${viewTitles[view]}</h2><span class="subtle">GRUNDGERÜST</span></header><div class="empty-state">Dieses Modul wird in einem der nächsten Entwicklungsschritte funktionsfähig eingerichtet.</div></section>`;
  });
});