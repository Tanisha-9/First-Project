const STATE = {
  unit: localStorage.getItem("weatherUnit") || "C",
  theme: localStorage.getItem("weatherTheme") || "dark",
  recent: JSON.parse(localStorage.getItem("recentCities") || "[]"),
  visited: new Set(JSON.parse(localStorage.getItem("visitedPlaces") || "[]")),
  lastCurrent: null,
  lastForecast: null,
  activePin: null,
};

const SURPRISE_CITIES = [
  "Tokyo", "Reykjavik", "Cape Town", "Rio de Janeiro", "Kolkata",
  "Zurich", "Sydney", "Cairo", "Toronto", "Singapore",
  "Lima", "Nairobi", "Oslo", "Bangkok", "Anchorage"
];

const TILE_URLS = {
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
  light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
};

// Apply initial theme
document.documentElement.setAttribute("data-theme", STATE.theme);

// Initialize Leaflet map
const map = L.map("map", { worldCopyJump: true, zoomControl: false }).setView([20, 0], 2);
L.control.zoom({ position: "bottomleft" }).addTo(map);

let tileLayer = L.tileLayer(TILE_URLS[STATE.theme], {
  attribution: "&copy; OpenStreetMap &copy; CARTO",
  maxZoom: 18,
}).addTo(map);

// DOM Elements
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");
const surpriseBtn = document.getElementById("surpriseBtn");
const unitToggle = document.getElementById("unitToggle");
const themeToggle = document.getElementById("themeToggle");
const scoreCount = document.getElementById("scoreCount");
const recentContainer = document.getElementById("recentSearches");
const statusMsg = document.getElementById("statusMsg");
const weatherContent = document.getElementById("weatherContent");

function updateHeaderUI() {
  scoreCount.textContent = STATE.visited.size;
  unitToggle.textContent = `°${STATE.unit}`;
  themeToggle.textContent = STATE.theme === "dark" ? "☀️" : "🌙";
  renderRecentChips();
}

function formatTemp(celsius) {
  if (STATE.unit === "F") {
    return `${Math.round((celsius * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(celsius)}°C`;
}

function setStatus(message, isError = false) {
  statusMsg.textContent = message;
  statusMsg.style.color = isError ? "#f87171" : "var(--text-muted)";
  statusMsg.classList.toggle("hidden", !message);
}

async function requestWeather(type, params) {
  const query = new URLSearchParams({ type, ...params });
  const res = await fetch(`/api/weather?${query.toString()}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Unable to fetch weather data.");
  }
  return data;
}

function dropPin(lat, lon) {
  if (STATE.activePin) {
    map.removeLayer(STATE.activePin);
  }
  STATE.activePin = L.circleMarker([lat, lon], {
    radius: 9,
    color: STATE.theme === "dark" ? "#38bdf8" : "#0284c7",
    fillColor: STATE.theme === "dark" ? "#38bdf8" : "#0284c7",
    fillOpacity: 0.75,
    weight: 2,
  }).addTo(map);
  map.flyTo([lat, lon], Math.max(map.getZoom(), 4), { duration: 0.7 });
}

function recordDiscovery(name, lat, lon) {
  const key = name && name.trim() ? name.trim() : `${lat.toFixed(1)}, ${lon.toFixed(1)}`;
  STATE.visited.add(key);
  localStorage.setItem("visitedPlaces", JSON.stringify([...STATE.visited]));
  scoreCount.textContent = STATE.visited.size;
}

function saveRecent(city) {
  const clean = city.trim();
  if (!clean) return;
  STATE.recent = [clean, ...STATE.recent.filter((c) => c.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
  localStorage.setItem("recentCities", JSON.stringify(STATE.recent));
  renderRecentChips();
}

function renderRecentChips() {
  recentContainer.replaceChildren();
  STATE.recent.forEach((city) => {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.type = "button";
    btn.textContent = city;
    btn.addEventListener("click", () => loadByCity(city));
    recentContainer.appendChild(btn);
  });
}

function renderWeather(current, forecast) {
  STATE.lastCurrent = current;
  STATE.lastForecast = forecast;

  const { lat, lon } = current.coord;
  const placeLabel = current.name
    ? `${current.name}${current.sys?.country ? `, ${current.sys.country}` : ""}`
    : `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;

  document.getElementById("cityName").textContent = placeLabel;
  document.getElementById("conditionDesc").textContent = current.weather?.[0]?.description || "";
  document.getElementById("weatherIcon").src = `https://openweathermap.org/img/wn/${current.weather?.[0]?.icon || "01d"}@2x.png`;
  document.getElementById("tempValue").textContent = formatTemp(current.main.temp);
  document.getElementById("feelsLike").textContent = `Feels like ${formatTemp(current.main.feels_like)}`;
  document.getElementById("humidity").textContent = `${current.main.humidity}%`;
  document.getElementById("wind").textContent = `${current.wind.speed} m/s`;
  document.getElementById("pressure").textContent = `${current.main.pressure} hPa`;
  document.getElementById("coords").textContent = `${lat.toFixed(2)}, ${lon.toFixed(2)}`;

  const forecastDiv = document.getElementById("forecast");
  forecastDiv.replaceChildren();
  for (let i = 0; i < forecast.list.length; i += 8) {
    const day = forecast.list[i];
    const card = document.createElement("div");
    card.className = "forecast-card";

    const dayName = document.createElement("div");
    dayName.textContent = new Date(day.dt_txt).toLocaleDateString(undefined, { weekday: "short" });

    const icon = document.createElement("img");
    icon.src = `https://openweathermap.org/img/wn/${day.weather?.[0]?.icon || "01d"}.png`;
    icon.alt = day.weather?.[0]?.main || "Forecast";

    const temp = document.createElement("div");
    temp.className = "forecast-temp";
    temp.textContent = formatTemp(day.main.temp);

    card.append(dayName, icon, temp);
    forecastDiv.appendChild(card);
  }

  weatherContent.classList.remove("hidden");
  setStatus("");
}

async function loadByCity(city) {
  const clean = city.trim();
  if (!clean) {
    setStatus("Please enter a city name.", true);
    return;
  }

  try {
    setStatus(`Searching ${clean}...`);
    const [current, forecast] = await Promise.all([
      requestWeather("weather", { q: clean }),
      requestWeather("forecast", { q: clean }),
    ]);
    dropPin(current.coord.lat, current.coord.lon);
    renderWeather(current, forecast);
    saveRecent(current.name || clean);
    recordDiscovery(current.name, current.coord.lat, current.coord.lon);
  } catch (err) {
    setStatus(err.message, true);
  }
}

async function loadByCoords(lat, lon) {
  try {
    setStatus("Scanning coordinates...");
    const wrappedLon = ((lon + 180) % 360 + 360) % 360 - 180;
    const params = { lat: lat.toFixed(4), lon: wrappedLon.toFixed(4) };
    dropPin(lat, wrappedLon);

    const [current, forecast] = await Promise.all([
      requestWeather("weather", params),
      requestWeather("forecast", params),
    ]);
    renderWeather(current, forecast);
    recordDiscovery(current.name, lat, wrappedLon);
  } catch (err) {
    setStatus(err.message, true);
  }
}

// Event Listeners
map.on("click", (e) => loadByCoords(e.latlng.lat, e.latlng.lng));

searchBtn.addEventListener("click", () => loadByCity(cityInput.value));
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadByCity(cityInput.value);
});

locationBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    return setStatus("Geolocation is not supported in this browser.", true);
  }
  setStatus("Detecting your location...");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => loadByCoords(coords.latitude, coords.longitude),
    () => setStatus("Location permission denied.", true)
  );
});

surpriseBtn.addEventListener("click", () => {
  const randomCity = SURPRISE_CITIES[Math.floor(Math.random() * SURPRISE_CITIES.length)];
  cityInput.value = randomCity;
  loadByCity(randomCity);
});

unitToggle.addEventListener("click", () => {
  STATE.unit = STATE.unit === "C" ? "F" : "C";
  localStorage.setItem("weatherUnit", STATE.unit);
  updateHeaderUI();
  if (STATE.lastCurrent && STATE.lastForecast) {
    renderWeather(STATE.lastCurrent, STATE.lastForecast);
  }
});

themeToggle.addEventListener("click", () => {
  STATE.theme = STATE.theme === "dark" ? "light" : "dark";
  localStorage.setItem("weatherTheme", STATE.theme);
  document.documentElement.setAttribute("data-theme", STATE.theme);

  map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(TILE_URLS[STATE.theme], {
    attribution: "&copy; OpenStreetMap &copy; CARTO",
    maxZoom: 18,
  }).addTo(map);

  if (STATE.activePin) {
    const color = STATE.theme === "dark" ? "#38bdf8" : "#0284c7";
    STATE.activePin.setStyle({ color, fillColor: color });
  }
  updateHeaderUI();
});

updateHeaderUI();
