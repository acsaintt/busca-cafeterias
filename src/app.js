// Busca de Cafeterias — Google Maps Platform (Places API New) + JavaScript puro.
const KEY_STORAGE = "gmaps_api_key";
const DEFAULT_CENTER = { lat: -23.5505, lng: -46.6333 }; // São Paulo
const FIELDS = ["id", "displayName", "location", "rating", "userRatingCount",
  "formattedAddress", "regularOpeningHours", "googleMapsURI"];

const $ = (id) => document.getElementById(id);
const els = {
  form: $("search-form"), query: $("query"), locate: $("locate"),
  openNow: $("open-now"), minRating: $("min-rating"), sort: $("sort"),
  status: $("status"), results: $("results"),
  dialog: $("key-dialog"), keyForm: $("key-form"), keyInput: $("key-input"),
};

let map, Place, AdvancedMarkerElement, LatLngBounds, infoWindow;
let places = [];            // resultados completos (com flag isOpen)
let markers = new Map();    // id -> marker

// ---------- Carregamento da API ----------
function loadMaps(key) {
  return new Promise((resolve, reject) => {
    window.__gmapsReady = resolve;
    window.gm_authFailure = () => {
      localStorage.removeItem(KEY_STORAGE);
      setStatus("Chave inválida ou sem permissão. Recarregue a página e informe outra chave.");
      reject(new Error("auth"));
    };
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}` +
            `&v=weekly&language=pt-BR&region=BR&loading=async&callback=__gmapsReady`;
    s.async = true;
    s.onerror = () => reject(new Error("load"));
    document.head.appendChild(s);
  });
}

async function init() {
  let key = localStorage.getItem(KEY_STORAGE);
  if (!key) key = await askKey();
  try {
    await loadMaps(key);
    const { Map, InfoWindow } = await google.maps.importLibrary("maps");
    ({ Place } = await google.maps.importLibrary("places"));
    ({ AdvancedMarkerElement } = await google.maps.importLibrary("marker"));
    ({ LatLngBounds } = await google.maps.importLibrary("core"));
    map = new Map($("map"), { center: DEFAULT_CENTER, zoom: 13, mapId: "DEMO_MAP_ID",
      mapTypeControl: false, streetViewControl: false });
    infoWindow = new InfoWindow();
  } catch {
    setStatus("Não foi possível carregar o Google Maps. Verifique a chave e a conexão.");
  }
}

function askKey() {
  return new Promise((resolve) => {
    els.dialog.showModal();
    els.keyForm.addEventListener("submit", () => {
      const key = els.keyInput.value.trim();
      localStorage.setItem(KEY_STORAGE, key);
      resolve(key);
    }, { once: true });
  });
}

// ---------- Busca ----------
const setStatus = (msg) => { els.status.textContent = msg; };

async function search({ text, center }) {
  if (!Place) return;
  setStatus("Buscando cafeterias…");
  try {
    let found;
    if (center) {
      ({ places: found } = await Place.searchNearby({
        fields: FIELDS, language: "pt-BR",
        locationRestriction: { center, radius: 2500 },
        includedPrimaryTypes: ["cafe", "coffee_shop"], maxResultCount: 20,
      }));
    } else {
      ({ places: found } = await Place.searchByText({
        fields: FIELDS, language: "pt-BR",
        textQuery: `cafeterias em ${text}`, includedType: "cafe", maxResultCount: 20,
      }));
    }
    // Calcula "aberta agora" em tempo real
    places = await Promise.all(found.map(async (p) => {
      let open;
      try { open = await p.isOpen(); } catch { open = undefined; }
      return { place: p, open };
    }));
    render(true);
  } catch (err) {
    console.error(err);
    setStatus("Erro na busca. Confirme que a Places API (New) está ativada no seu projeto.");
  }
}

// ---------- Renderização ----------
function visiblePlaces() {
  const min = parseFloat(els.minRating.value);
  let list = places.filter(({ place, open }) =>
    (!els.openNow.checked || open === true) && (place.rating ?? 0) >= min);
  if (els.sort.value === "rating") list.sort((a, b) => (b.place.rating ?? 0) - (a.place.rating ?? 0));
  if (els.sort.value === "reviews") list.sort((a, b) => (b.place.userRatingCount ?? 0) - (a.place.userRatingCount ?? 0));
  return list;
}

function render(fit) {
  markers.forEach((m) => (m.map = null));
  markers.clear();
  els.results.replaceChildren();
  const list = visiblePlaces();
  setStatus(list.length ? `${list.length} cafeteria${list.length > 1 ? "s" : ""} encontrada${list.length > 1 ? "s" : ""}.`
                        : "Nenhuma cafeteria com esses filtros.");
  const bounds = new LatLngBounds();

  for (const { place, open } of list) {
    const li = document.createElement("li");
    li.className = "card"; li.dataset.id = place.id; li.tabIndex = 0;

    const h = document.createElement("h2"); h.textContent = place.displayName;
    const meta = document.createElement("div"); meta.className = "meta";
    if (place.rating) {
      const r = document.createElement("span"); r.className = "rating";
      r.textContent = `★ ${place.rating.toFixed(1).replace(".", ",")}`;
      const n = document.createElement("span");
      n.textContent = `(${place.userRatingCount ?? 0} avaliações)`;
      meta.append(r, n);
    }
    if (open !== undefined) {
      const b = document.createElement("span");
      b.className = `badge ${open ? "open" : "closed"}`;
      b.textContent = open ? "Aberta agora" : "Fechada";
      meta.append(b);
    }
    const addr = document.createElement("address"); addr.textContent = place.formattedAddress ?? "";
    const a = document.createElement("a");
    a.href = place.googleMapsURI; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Abrir no Google Maps";
    a.addEventListener("click", (e) => e.stopPropagation());
    li.append(h, meta, addr, a);
    els.results.append(li);

    const marker = new AdvancedMarkerElement({ map, position: place.location, title: place.displayName });
    marker.addListener("click", () => select(place.id, true));
    markers.set(place.id, marker);
    bounds.extend(place.location);

    const activate = () => select(place.id, false);
    li.addEventListener("click", activate);
    li.addEventListener("keydown", (e) => { if (e.key === "Enter") activate(); });
  }
  if (fit && list.length) map.fitBounds(bounds, 60);
}

function select(id, scroll) {
  document.querySelectorAll(".card").forEach((c) => c.classList.toggle("active", c.dataset.id === id));
  const marker = markers.get(id);
  const item = places.find((p) => p.place.id === id);
  if (!marker || !item) return;
  map.panTo(marker.position);
  const box = document.createElement("strong"); box.textContent = item.place.displayName;
  infoWindow.setContent(box); infoWindow.open({ map, anchor: marker });
  if (scroll) document.querySelector(`.card[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ---------- Eventos ----------
els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = els.query.value.trim();
  if (text) search({ text });
});

els.locate.addEventListener("click", () => {
  if (!navigator.geolocation) return setStatus("Seu navegador não suporta geolocalização.");
  setStatus("Obtendo sua localização…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => search({ center: { lat: coords.latitude, lng: coords.longitude } }),
    () => setStatus("Não foi possível obter sua localização. Digite um endereço."),
    { timeout: 10000 });
});

[els.openNow, els.minRating, els.sort].forEach((el) => el.addEventListener("change", () => places.length && render(false)));

init();
