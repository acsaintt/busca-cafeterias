// Busca de Cafeterias — Leaflet + OpenStreetMap (Nominatim e Overpass). Sem chave de API.
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const DEFAULT_CENTER = [-23.5505, -46.6333]; // São Paulo
const MAX_RADIUS = 5000;                     // busca sempre 5 km; o filtro de raio é local
const CACHE_TTL = 12 * 60 * 60 * 1000;

const $ = (id) => document.getElementById(id);
const els = {
  form: $("search-form"), query: $("query"), locate: $("locate"),
  radius: $("radius"), wifi: $("wifi"), outdoor: $("outdoor"), sort: $("sort"),
  status: $("status"), results: $("results"),
};

const map = L.map("map").setView(DEFAULT_CENTER, 13);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);
const layer = L.layerGroup().addTo(map);

let cafes = [];
let center = null;
let placeLabel = "";
let partialNote = "";
let searchId = 0;
const markers = new Map();
const setStatus = (msg) => { els.status.textContent = msg; };

// ---------- Nominatim (máx. 1 requisição por segundo, conforme a política de uso) ----------
let lastNominatim = 0;
async function nominatimFetch(url) {
  const wait = lastNominatim + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastNominatim = Date.now();
  const res = await fetch(url);
  if (!res.ok) throw new Error("nominatim " + res.status);
  return res.json();
}

async function geocode(text) {
  // Prefere resultados perto da área exibida no mapa (evita "Pinheiros" de outro estado)
  const b = map.getBounds().pad(1);
  const viewbox = [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].join(",");
  const [hit] = await nominatimFetch(
    `${NOMINATIM}?q=${encodeURIComponent(text)}&format=jsonv2&limit=1&accept-language=pt-BR&viewbox=${viewbox}`);
  return hit ? { coords: [parseFloat(hit.lat), parseFloat(hit.lon)], label: hit.display_name } : null;
}

function bboxOf(lat, lon) {
  const dLat = MAX_RADIUS / 111320;
  const dLon = MAX_RADIUS / (111320 * Math.cos((lat * Math.PI) / 180));
  return { s: lat - dLat, w: lon - dLon, n: lat + dLat, e: lon + dLon };
}

// Resposta rápida e parcial (até 40 resultados)
async function fetchViaNominatim([lat, lon]) {
  const { s, w, n, e } = bboxOf(lat, lon);
  const data = await nominatimFetch(
    `${NOMINATIM}?amenity=cafe&format=jsonv2&limit=40&bounded=1&extratags=1` +
    `&viewbox=${w},${n},${e},${s}&accept-language=pt-BR`);
  return data.map((h) => {
    const t = h.extratags ?? {};
    return {
      id: `${h.osm_type}/${h.osm_id}`, lat: parseFloat(h.lat), lon: parseFloat(h.lon),
      name: h.name || "Cafeteria sem nome",
      address: (h.display_name ?? "").split(",").slice(1, 3).join(",").trim(),
      hours: t.opening_hours,
      wifi: ["wlan", "wifi", "yes"].includes(t.internet_access),
      outdoor: t.outdoor_seating === "yes",
      website: safeUrl(t.website ?? t["contact:website"]),
    };
  });
}

// ---------- Overpass (lista completa) ----------
// Dispara o 1º servidor; se demorar, dispara os outros. Vence o primeiro que responder.
function overpass(query) {
  const body = "data=" + encodeURIComponent(query);
  const ctrls = [];
  let done = false;
  const attempt = async (url) => {
    const c = new AbortController(); ctrls.push(c);
    const timer = setTimeout(() => c.abort(), 15000);
    try {
      const res = await fetch(url, {
        method: "POST", body, signal: c.signal,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });
      if (!res.ok) throw new Error("http " + res.status);
      const data = await res.json();
      if (data.remark && /runtime error|timed out|timeout/i.test(data.remark)) throw new Error("remark");
      return data;
    } catch (err) {
      console.warn(`Overpass falhou (${url}):`, err.message);
      throw err;
    } finally { clearTimeout(timer); }
  };
  const tries = OVERPASS.map((url, i) => new Promise((resolve, reject) => {
    setTimeout(() => (done ? reject(new Error("skipped")) : attempt(url).then(resolve, reject)), i * 2000);
  }));
  return Promise.any(tries)
    .catch(() => { throw new Error("overpass"); })
    .finally(() => { done = true; ctrls.forEach((c) => c.abort()); });
}

const cacheKey = ([lat, lon]) => `cafes:${lat.toFixed(3)},${lon.toFixed(3)}`;

function readCache(c) {
  try {
    const hit = JSON.parse(localStorage.getItem(cacheKey(c)));
    if (hit && Date.now() - hit.t < CACHE_TTL) return hit.list;
  } catch { /* sem cache */ }
  return null;
}

async function fetchOverpassCafes(c) {
  const { s, w, n, e } = bboxOf(c[0], c[1]);
  const bbox = [s, w, n, e].map((x) => x.toFixed(5)).join(",");
  const query = `[out:json][timeout:25];(node["amenity"="cafe"](${bbox});way["amenity"="cafe"](${bbox}););out center tags 300;`;
  const data = await overpass(query);
  const list = data.elements.map(parse).filter(Boolean);
  try { localStorage.setItem(cacheKey(c), JSON.stringify({ t: Date.now(), list })); } catch { /* cheio */ }
  return list;
}

function parse(el) {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (lat == null || lon == null) return null;
  const t = el.tags ?? {};
  const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", ");
  const address = [street, t["addr:suburb"] ?? t["addr:neighbourhood"], t["addr:city"]].filter(Boolean).join(" – ");
  return {
    id: `${el.type}/${el.id}`, lat, lon,
    name: t.name ?? "Cafeteria sem nome",
    address,
    hours: t.opening_hours,
    wifi: ["wlan", "wifi", "yes"].includes(t.internet_access),
    outdoor: t.outdoor_seating === "yes",
    website: safeUrl(t.website ?? t["contact:website"]),
  };
}

function safeUrl(u) {
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}

function haversine([la1, lo1], [la2, lo2]) {
  const r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(la2 - la1) / 2) ** 2 +
    Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(r(lo2 - lo1) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);

// ---------- Busca ----------
function radiusFor(wanted) {
  const steps = [...els.radius.options].map((o) => parseInt(o.value, 10));
  let r = wanted;
  while (!cafes.some((c) => c.distance <= r)) {   // nada no raio: usa o menor que tenha resultado
    const next = steps.find((x) => x > r);
    if (!next) return wanted;
    r = next;
  }
  return r;
}

async function search({ text, coords }) {
  const id = ++searchId;
  try {
    if (coords) {
      center = coords; placeLabel = "sua localização";
    } else {
      setStatus("Procurando o local…");
      const g = await geocode(text);
      if (id !== searchId) return;
      if (!g) return setStatus("Local não encontrado. Tente incluir a cidade, como “Pinheiros, São Paulo”.");
      center = g.coords; placeLabel = g.label.split(",").slice(0, 3).join(",");
    }
    map.setView(center, 14);

    const wanted = parseInt(els.radius.value, 10);
    const show = (list, note) => {
      if (id !== searchId) return;
      cafes = list.map((c) => ({ ...c, distance: haversine(center, [c.lat, c.lon]) }));
      partialNote = note;
      els.radius.value = String(radiusFor(wanted));
      render(true);
    };

    const cached = readCache(center);
    if (cached) return show(cached, "");

    setStatus("Buscando cafeterias…");
    let gotFull = false;
    // 1) resposta rápida (parcial) e 2) lista completa, em paralelo: vale o que chegar primeiro
    const quick = fetchViaNominatim(center)
      .then((list) => {
        if (list.length && !gotFull) show(list, " Resultados parciais; carregando o restante…");
        return list.length;
      })
      .catch((err) => { console.warn("Nominatim (cafés) falhou:", err.message); return 0; });

    try {
      const full = await fetchOverpassCafes(center);
      gotFull = true;
      show(full, "");
    } catch {
      const n = await quick;
      if (id !== searchId) return;
      if (n) { partialNote = " Resultados parciais: o servidor principal está indisponível."; render(false); }
      else setStatus("Os servidores de dados não responderam. Tente novamente em instantes.");
    }
  } catch (err) {
    console.error(err);
    if (id === searchId) setStatus("Não foi possível buscar agora. Verifique sua conexão.");
  }
}

// ---------- Renderização ----------
function visible() {
  const radius = parseInt(els.radius.value, 10);
  const list = cafes.filter((c) => c.distance <= radius &&
    (!els.wifi.checked || c.wifi) && (!els.outdoor.checked || c.outdoor));
  list.sort(els.sort.value === "name"
    ? (a, b) => a.name.localeCompare(b.name, "pt-BR")
    : (a, b) => a.distance - b.distance);
  return list;
}

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

function render(fit) {
  layer.clearLayers(); markers.clear(); els.results.replaceChildren();
  L.circleMarker(center, { radius: 7, color: "#0f5c4d", fillOpacity: 0.9 }).bindTooltip("Ponto da busca").addTo(layer);

  const list = visible();
  const raio = els.radius.selectedOptions[0].text;
  const radiusNow = parseInt(els.radius.value, 10);
  if (list.length) {
    setStatus(`${list.length} cafeteria${list.length > 1 ? "s" : ""} em até ${raio} de ${placeLabel}.${partialNote}`);
  } else if (cafes.some((c) => c.distance <= radiusNow)) {
    setStatus("Nenhuma cafeteria com esses filtros. Poucas têm Wi-Fi ou mesas ao ar livre cadastrados no OpenStreetMap; tente desmarcar.");
  } else {
    setStatus(`Nenhuma cafeteria mapeada em até ${raio} de ${placeLabel}. Confira se o local está certo e inclua a cidade na busca.`);
  }

  const points = [center];
  for (const c of list) {
    const li = el("li", "card"); li.dataset.id = c.id; li.tabIndex = 0;
    const meta = el("div", "meta");
    meta.append(el("span", "dist", fmtDist(c.distance)));
    li.append(el("h2", null, c.name), meta);
    if (c.address) li.append(el("address", null, c.address));

    const tags = el("div", "tags");
    if (c.wifi) tags.append(el("span", "tag", "Wi-Fi"));
    if (c.outdoor) tags.append(el("span", "tag", "Ao ar livre"));
    if (tags.children.length) li.append(tags);
    if (c.hours) li.append(el("div", "hours", `Horário: ${c.hours}`));

    const links = el("div", "links");
    const osm = el("a", null, "Ver no OpenStreetMap");
    osm.href = `https://www.openstreetmap.org/${c.id}`; osm.target = "_blank"; osm.rel = "noopener";
    links.append(osm);
    if (c.website) {
      const w = el("a", null, "Site"); w.href = c.website; w.target = "_blank"; w.rel = "noopener";
      links.append(w);
    }
    links.querySelectorAll("a").forEach((a) => a.addEventListener("click", (e) => e.stopPropagation()));
    li.append(links);
    els.results.append(li);

    const m = L.marker([c.lat, c.lon]).addTo(layer).bindPopup(el("strong", null, c.name));
    m.on("click", () => select(c.id, true));
    markers.set(c.id, m);
    points.push([c.lat, c.lon]);

    li.addEventListener("click", () => select(c.id, false));
    li.addEventListener("keydown", (e) => { if (e.key === "Enter") select(c.id, false); });
  }
  if (fit && points.length > 1) map.fitBounds(points, { padding: [40, 40] });
}

function select(id, scroll) {
  document.querySelectorAll(".card").forEach((c) => c.classList.toggle("active", c.dataset.id === id));
  const m = markers.get(id);
  if (m) { map.panTo(m.getLatLng()); m.openPopup(); }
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
    ({ coords }) => search({ coords: [coords.latitude, coords.longitude] }),
    () => setStatus("Não foi possível obter sua localização. Digite um endereço."),
    { timeout: 10000 });
});

[els.wifi, els.outdoor, els.sort].forEach((x) => x.addEventListener("change", () => cafes.length && render(false)));
els.radius.addEventListener("change", () => cafes.length && render(true));
