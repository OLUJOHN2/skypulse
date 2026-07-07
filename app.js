const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const REVERSE_GEO_URL =
  "https://api.bigdatacloud.net/data/reverse-geocode-client";

const STORAGE_KEYS = {
  RECENTS: "skyline_recent_cities",
  UNIT: "skyline_unit",
};

const WEATHER_CODES = {
  0: { emoji: "☀️", desc: "Clear sky", condition: "clear" },
  1: { emoji: "🌤️", desc: "Mainly clear", condition: "clear" },
  2: { emoji: "⛅", desc: "Partly cloudy", condition: "cloudy" },
  3: { emoji: "☁️", desc: "Overcast", condition: "cloudy" },
  45: { emoji: "🌫️", desc: "Fog", condition: "fog" },
  48: { emoji: "🌫️", desc: "Rime fog", condition: "fog" },
  51: { emoji: "🌦️", desc: "Light drizzle", condition: "rain" },
  53: { emoji: "🌦️", desc: "Drizzle", condition: "rain" },
  55: { emoji: "🌧️", desc: "Dense drizzle", condition: "rain" },
  56: { emoji: "🌧️", desc: "Freezing drizzle", condition: "rain" },
  57: { emoji: "🌧️", desc: "Freezing drizzle", condition: "rain" },
  61: { emoji: "🌧️", desc: "Slight rain", condition: "rain" },
  63: { emoji: "🌧️", desc: "Rain", condition: "rain" },
  65: { emoji: "🌧️", desc: "Heavy rain", condition: "rain" },
  66: { emoji: "🌧️", desc: "Freezing rain", condition: "rain" },
  67: { emoji: "🌧️", desc: "Heavy freezing rain", condition: "rain" },
  71: { emoji: "🌨️", desc: "Slight snow", condition: "snow" },
  73: { emoji: "❄️", desc: "Snow", condition: "snow" },
  75: { emoji: "❄️", desc: "Heavy snow", condition: "snow" },
  77: { emoji: "❄️", desc: "Snow grains", condition: "snow" },
  80: { emoji: "🌦️", desc: "Rain showers", condition: "rain" },
  81: { emoji: "🌧️", desc: "Rain showers", condition: "rain" },
  82: { emoji: "⛈️", desc: "Violent rain showers", condition: "storm" },
  85: { emoji: "🌨️", desc: "Snow showers", condition: "snow" },
  86: { emoji: "❄️", desc: "Heavy snow showers", condition: "snow" },
  95: { emoji: "⛈️", desc: "Thunderstorm", condition: "storm" },
  96: { emoji: "⛈️", desc: "Thunderstorm with hail", condition: "storm" },
  99: { emoji: "⛈️", desc: "Thunderstorm with heavy hail", condition: "storm" },
};

function getWeatherInfo(code) {
  return (
    WEATHER_CODES[code] || { emoji: "❓", desc: "Unknown", condition: "clear" }
  );
}

function buildIconDataUri(emoji) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <text x="50" y="62" font-size="64" text-anchor="middle">${emoji}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function toFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}

function formatTemp(celsius, unit) {
  const value = unit === "F" ? toFahrenheit(celsius) : celsius;
  return `${Math.round(value)}°${unit}`;
}

function degToCompass(deg) {
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return directions[Math.round(deg / 45) % 8];
}

function formatClock(date) {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function formatHourLabel(isoString) {
  const date = new Date(isoString);
  return date.toLocaleTimeString("en-US", { hour: "numeric" });
}

function formatDayLabel(isoString, index) {
  if (index === 0) return "Today";
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

function getRecents() {
  const raw = localStorage.getItem(STORAGE_KEYS.RECENTS);
  return raw ? JSON.parse(raw) : [];
}

function saveRecent(city) {
  const existing = getRecents().filter(
    (c) => !(c.name === city.name && c.country === city.country),
  );
  const updated = [city, ...existing].slice(0, 5);
  localStorage.setItem(STORAGE_KEYS.RECENTS, JSON.stringify(updated));
  return updated;
}

function clearRecents() {
  localStorage.removeItem(STORAGE_KEYS.RECENTS);
}

function getStoredUnit() {
  return localStorage.getItem(STORAGE_KEYS.UNIT) || "C";
}

function setStoredUnit(unit) {
  localStorage.setItem(STORAGE_KEYS.UNIT, unit);
}

async function geocodeCity(name) {
  const url = `${GEOCODE_URL}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("network");
  const data = await response.json();
  if (!data.results || data.results.length === 0) throw new Error("not_found");
  const result = data.results[0];
  return {
    name: result.name,
    country: result.country || "",
    latitude: result.latitude,
    longitude: result.longitude,
  };
}

async function reverseGeocode(lat, lon) {
  try {
    const url = `${REVERSE_GEO_URL}?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("network");
    const data = await response.json();
    return {
      name: data.city || data.locality || "Your Location",
      country: data.countryName || "",
      latitude: lat,
      longitude: lon,
    };
  } catch {
    return {
      name: "Your Location",
      country: "",
      latitude: lat,
      longitude: lon,
    };
  }
}

async function fetchWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
      "surface_pressure",
      "cloud_cover",
      "is_day",
      "uv_index",
    ].join(","),
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset",
    visibility: "true",
    timezone: "auto",
    forecast_days: 6,
  });

  const response = await fetch(`${WEATHER_URL}?${params.toString()}`);
  if (!response.ok) throw new Error("network");
  return response.json();
}

const el = {
  form: document.getElementById("search-form"),
  input: document.getElementById("city-input"),
  searchToggle: document.getElementById("search-toggle"),
  locateBtn: document.getElementById("locate-btn"),
  unitToggle: document.getElementById("unit-toggle"),
  unitC: document.getElementById("unit-c"),
  unitF: document.getElementById("unit-f"),
  recentsSection: document.getElementById("recents-section"),
  recentsList: document.getElementById("recents-list"),
  clearRecentsBtn: document.getElementById("clear-recents"),
  loading: document.getElementById("loading-state"),
  error: document.getElementById("error-state"),
  errorMessage: document.getElementById("error-message"),
  emptyState: document.getElementById("empty-state"),
  currentSection: document.getElementById("current-weather"),
  cityName: document.getElementById("city-name"),
  countryName: document.getElementById("country-name"),
  currentDate: document.getElementById("current-date"),
  currentTime: document.getElementById("current-time"),
  currentIcon: document.getElementById("current-icon"),
  currentTemp: document.getElementById("current-temp"),
  currentDesc: document.getElementById("current-desc"),
  feelsLike: document.getElementById("feels-like"),
  detailsSection: document.getElementById("details-section"),
  detailHumidity: document.getElementById("detail-humidity"),
  detailWind: document.getElementById("detail-wind"),
  detailWindDir: document.getElementById("detail-wind-dir"),
  detailPressure: document.getElementById("detail-pressure"),
  detailVisibility: document.getElementById("detail-visibility"),
  detailClouds: document.getElementById("detail-clouds"),
  detailUv: document.getElementById("detail-uv"),
  detailSunrise: document.getElementById("detail-sunrise"),
  detailSunset: document.getElementById("detail-sunset"),
  hourlySection: document.getElementById("hourly-section"),
  hourlyList: document.getElementById("hourly-list"),
  forecastSection: document.getElementById("forecast-section"),
  forecastList: document.getElementById("forecast-list"),
  sky: document.getElementById("sky"),
};

const state = {
  unit: getStoredUnit(),
  data: null,
  location: null,
  clockTimer: null,
};

function showLoading() {
  el.loading.hidden = false;
  el.error.hidden = true;
  el.emptyState.hidden = true;
  el.form.querySelector(".search__submit").disabled = true;
}

function hideLoading() {
  el.loading.hidden = true;
  el.form.querySelector(".search__submit").disabled = false;
}

function showError(message) {
  hideLoading();
  el.error.hidden = false;
  el.errorMessage.textContent = message;
  el.currentSection.hidden = true;
  el.detailsSection.hidden = true;
  el.hourlySection.hidden = true;
  el.forecastSection.hidden = true;
  el.emptyState.hidden = true;
}

function hideError() {
  el.error.hidden = true;
}

function updateSky(conditionClass, isNight) {
  el.sky.classList.remove(
    "condition-clear",
    "condition-cloudy",
    "condition-rain",
    "condition-snow",
    "condition-storm",
    "condition-fog",
  );
  el.sky.classList.add(`condition-${conditionClass}`);
  el.sky.classList.toggle("is-night", isNight);
}

function startLocalClock(utcOffsetSeconds) {
  if (state.clockTimer) clearInterval(state.clockTimer);

  const tick = () => {
    const now = new Date(Date.now() + utcOffsetSeconds * 1000);
    el.currentTime.textContent = formatClock(now);
    el.currentDate.textContent = formatDate(now);
  };

  tick();
  state.clockTimer = setInterval(tick, 1000);
}

function renderCurrent(payload, location) {
  const { current, utc_offset_seconds } = payload;
  const info = getWeatherInfo(current.weather_code);
  const isNight = current.is_day === 0;

  el.cityName.textContent = location.name;
  el.countryName.textContent = location.country;
  el.currentIcon.src = buildIconDataUri(info.emoji);
  el.currentIcon.alt = info.desc;
  el.currentTemp.textContent = formatTemp(current.temperature_2m, state.unit);
  el.currentDesc.textContent = info.desc;
  el.feelsLike.textContent = formatTemp(
    current.apparent_temperature,
    state.unit,
  );

  startLocalClock(utc_offset_seconds);
  updateSky(info.condition, isNight);
  el.currentSection.hidden = false;
}

function renderDetails(payload) {
  const { current, daily } = payload;

  el.detailHumidity.textContent = `${current.relative_humidity_2m}%`;
  el.detailWind.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  el.detailWindDir.textContent = degToCompass(current.wind_direction_10m);
  el.detailPressure.textContent = `${Math.round(current.surface_pressure)} hPa`;
  el.detailVisibility.textContent = current.visibility
    ? `${(current.visibility / 1000).toFixed(1)} km`
    : "—";
  el.detailClouds.textContent = `${current.cloud_cover}%`;
  el.detailUv.textContent =
    current.uv_index != null ? current.uv_index.toFixed(1) : "—";

  const sunrise = new Date(daily.sunrise[0]);
  const sunset = new Date(daily.sunset[0]);
  el.detailSunrise.textContent = formatClock(sunrise);
  el.detailSunset.textContent = formatClock(sunset);

  el.detailsSection.hidden = false;
}

function renderHourly(payload) {
  const { hourly } = payload;
  const nowIndex = hourly.time.findIndex((t) => new Date(t) >= new Date());
  const startIndex = nowIndex === -1 ? 0 : nowIndex;
  const slice = hourly.time.slice(startIndex, startIndex + 12);

  el.hourlyList.innerHTML = "";

  slice.forEach((time, i) => {
    const index = startIndex + i;
    const info = getWeatherInfo(hourly.weather_code[index]);
    const li = document.createElement("li");
    li.className = "hour-card";
    li.innerHTML = `
      <span class="hour-card__time">${i === 0 ? "Now" : formatHourLabel(time)}</span>
      <img src="${buildIconDataUri(info.emoji)}" alt="${info.desc}" width="34" height="34">
      <span class="hour-card__temp">${formatTemp(hourly.temperature_2m[index], state.unit)}</span>
      <span class="hour-card__rain">💧 ${hourly.precipitation_probability[index]}%</span>
    `;
    el.hourlyList.appendChild(li);
  });

  el.hourlySection.hidden = false;
}

function renderForecast(payload) {
  const { daily } = payload;
  el.forecastList.innerHTML = "";

  daily.time.slice(0, 5).forEach((time, index) => {
    const info = getWeatherInfo(daily.weather_code[index]);
    const li = document.createElement("li");
    li.className = "forecast-card";
    li.innerHTML = `
      <span class="forecast-card__day">${formatDayLabel(time, index)}</span>
      <img src="${buildIconDataUri(info.emoji)}" alt="${info.desc}" width="30" height="30">
      <span class="forecast-card__desc">${info.desc}</span>
      <span class="forecast-card__temps">
        <span class="max">${formatTemp(daily.temperature_2m_max[index], state.unit)}</span>
        &nbsp;/&nbsp;
        <span class="min">${formatTemp(daily.temperature_2m_min[index], state.unit)}</span>
      </span>
    `;
    el.forecastList.appendChild(li);
  });

  el.forecastSection.hidden = false;
}

function renderAll() {
  if (!state.data || !state.location) return;
  hideError();
  renderCurrent(state.data, state.location);
  renderDetails(state.data);
  renderHourly(state.data);
  renderForecast(state.data);
}

function renderRecents() {
  const recents = getRecents();
  el.recentsSection.hidden = recents.length === 0;
  el.recentsList.innerHTML = "";

  recents.forEach((city) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${city.name}${city.country ? ", " + city.country : ""}`;
    button.addEventListener("click", () => loadWeatherForLocation(city));
    li.appendChild(button);
    el.recentsList.appendChild(li);
  });
}

function updateUnitToggleUI() {
  el.unitC.classList.toggle("unit--active", state.unit === "C");
  el.unitF.classList.toggle("unit--active", state.unit === "F");
}

async function loadWeatherForLocation(location) {
  showLoading();
  try {
    const payload = await fetchWeather(location.latitude, location.longitude);
    state.data = payload;
    state.location = location;
    renderAll();
    saveRecent(location);
    renderRecents();
  } catch (err) {
    if (err.message === "not_found") {
      showError("City not found. Try a different spelling.");
    } else {
      showError("Could not reach the weather service. Check your connection.");
    }
  } finally {
    hideLoading();
  }
}

async function toggleSearchInput(forceOpen) {
  const isOpen = forceOpen ?? !el.form.classList.contains("is-search-open");
  el.form.classList.toggle("is-search-open", isOpen);
  el.searchToggle.setAttribute("aria-expanded", String(isOpen));

  if (isOpen) {
    el.input.focus();
  }
}

async function handleSearch(event) {
  event.preventDefault();
  const query = el.input.value.trim();

  if (!query) {
    showError("Type a city name to search.");
    return;
  }

  showLoading();
  try {
    const location = await geocodeCity(query);
    await loadWeatherForLocation(location);
    el.input.value = "";
  } catch (err) {
    if (err.message === "not_found") {
      showError("City not found. Try a different spelling.");
    } else {
      showError("Could not reach the weather service. Check your connection.");
    }
    hideLoading();
  }
}

function handleLocate() {
  if (!navigator.geolocation) {
    showError("Location is not supported on this device.");
    return;
  }

  showLoading();
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      const location = await reverseGeocode(latitude, longitude);
      await loadWeatherForLocation(location);
    },
    () => {
      showError("Location permission denied. Search for a city instead.");
    },
  );
}

function handleUnitToggle() {
  state.unit = state.unit === "C" ? "F" : "C";
  setStoredUnit(state.unit);
  updateUnitToggleUI();
  renderAll();
}

function handleClearRecents() {
  clearRecents();
  renderRecents();
}

async function init() {
  updateUnitToggleUI();
  renderRecents();

  el.form.addEventListener("submit", handleSearch);
  el.searchToggle.addEventListener("click", () => toggleSearchInput());
  el.locateBtn.addEventListener("click", handleLocate);
  el.unitToggle.addEventListener("click", handleUnitToggle);
  el.clearRecentsBtn.addEventListener("click", handleClearRecents);

  document.addEventListener("click", (event) => {
    if (!el.form.contains(event.target) && el.form.classList.contains("is-search-open")) {
      toggleSearchInput(false);
    }
  });

  if (!navigator.geolocation) {
    try {
      const location = await geocodeCity("London");
      await loadWeatherForLocation(location);
    } catch {
      showError("Could not load a default city. Try searching manually.");
    }
    return;
  }

  showLoading();
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      try {
        const location = await reverseGeocode(latitude, longitude);
        await loadWeatherForLocation(location);
      } catch {
        showError("Could not load your location. Try searching manually.");
      }
    },
    async () => {
      try {
        const location = await geocodeCity("London");
        await loadWeatherForLocation(location);
      } catch {
        showError("Could not load a default city. Try searching manually.");
      }
    },
  );
}

init();
