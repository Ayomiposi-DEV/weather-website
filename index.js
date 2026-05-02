/* ──────────────────────────────────────────
   WEATHER APP · app.js
   Uses Open-Meteo (no API key required)
   ────────────────────────────────────────── */

"use strict";

// ── WMO Weather Code → label + emoji ──────────────────────────────────────
const WMO = {
	0: { label: "Clear sky", icon: "☀️" },
	1: { label: "Mainly clear", icon: "🌤️" },
	2: { label: "Partly cloudy", icon: "⛅" },
	3: { label: "Overcast", icon: "☁️" },
	45: { label: "Foggy", icon: "🌫️" },
	48: { label: "Icy fog", icon: "🌫️" },
	51: { label: "Light drizzle", icon: "🌦️" },
	53: { label: "Drizzle", icon: "🌦️" },
	55: { label: "Heavy drizzle", icon: "🌧️" },
	61: { label: "Light rain", icon: "🌧️" },
	63: { label: "Rain", icon: "🌧️" },
	65: { label: "Heavy rain", icon: "🌧️" },
	71: { label: "Light snow", icon: "🌨️" },
	73: { label: "Snow", icon: "❄️" },
	75: { label: "Heavy snow", icon: "❄️" },
	77: { label: "Snow grains", icon: "🌨️" },
	80: { label: "Light showers", icon: "🌦️" },
	81: { label: "Showers", icon: "🌧️" },
	82: { label: "Violent showers", icon: "⛈️" },
	85: { label: "Snow showers", icon: "🌨️" },
	86: { label: "Heavy snow showers", icon: "❄️" },
	95: { label: "Thunderstorm", icon: "⛈️" },
	96: { label: "Thunderstorm w/ hail", icon: "⛈️" },
	99: { label: "Thunderstorm w/ hail", icon: "⛈️" },
};

function wmoInfo(code) {
	return WMO[code] ?? { label: "Unknown", icon: "🌡️" };
}

// ── Day name helper ──────────────────────────────────────────────────────
function formatDate(dateStr) {
	const d = new Date(dateStr + "T12:00:00");
	return {
		day: d.toLocaleDateString(undefined, { weekday: "long" }),
		short: d.toLocaleDateString(undefined, { weekday: "short" }),
		date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
	};
}

// ── DOM refs ─────────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const loadingEl = $("loading");
const errorEl = $("error-state");
const errorMsgEl = $("error-msg");
const todaySection = $("today-section");
const forecastSection = $("forecast-section");
const locationName = $("location-name");

function showLoading() {
	loadingEl.classList.remove("d-none");
	errorEl.classList.add("d-none");
	todaySection.classList.add("d-none");
	forecastSection.classList.add("d-none");
}

function showError(msg) {
	loadingEl.classList.add("d-none");
	errorMsgEl.textContent = msg;
	errorEl.classList.remove("d-none");
}

function showWeather() {
	loadingEl.classList.add("d-none");
	todaySection.classList.remove("d-none");
	forecastSection.classList.remove("d-none");
}

// ── Reverse-geocode with Open-Meteo geocoding ────────────────────────────
async function getCityName(lat, lon) {
	try {
		const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
		const res = await fetch(url, { headers: { "Accept-Language": "en" } });
		const data = await res.json();
		return data.address?.city || data.address?.town || data.address?.village || data.address?.county || "Your Location";
	} catch {
		return "Your Location";
	}
}

// ── Fetch weather from Open-Meteo ─────────────────────────────────────────
async function fetchWeather(lat, lon) {
	const params = new URLSearchParams({
		latitude: lat,
		longitude: lon,
		daily: [
			"weathercode",
			"temperature_2m_max",
			"temperature_2m_min",
			"precipitation_probability_max",
			"windspeed_10m_max",
			"uv_index_max",
		].join(","),
		current_weather: "true",
		temperature_unit: "fahrenheit", // change to "celsius" if preferred
		windspeed_unit: "mph",
		timezone: "auto",
		forecast_days: 5, // today + 4 more
	});

	const url = `https://api.open-meteo.com/v1/forecast?${params}`;
	const res = await fetch(url);
	if (!res.ok) throw new Error(`API error: ${res.status}`);
	return res.json();
}

// ── Render TODAY section ──────────────────────────────────────────────────
function renderToday(data) {
	const cw = data.current_weather;
	const d = data.daily;
	const idx = 0; // today

	const info = wmoInfo(d.weathercode[idx]);
	const fmt = formatDate(d.time[idx]);

	$("today-date").textContent = `${fmt.day}, ${fmt.date}`;
	$("today-icon").textContent = info.icon;
	$("today-temp").textContent = `${Math.round(cw.temperature)}°`;
	$("today-desc").textContent = info.label;

	const details = [
		{
			icon: "bi-thermometer-half",
			label: "High / Low",
			value: `${Math.round(d.temperature_2m_max[idx])}° / ${Math.round(d.temperature_2m_min[idx])}°`,
		},
		{ icon: "bi-wind", label: "Wind", value: `${Math.round(d.windspeed_10m_max[idx])} mph` },
		{ icon: "bi-droplet-fill", label: "Rain chance", value: `${d.precipitation_probability_max[idx] ?? 0}%` },
		{ icon: "bi-sun-fill", label: "UV Index", value: `${Math.round(d.uv_index_max[idx] ?? 0)}` },
	];

	$("today-details").innerHTML = details
		.map(
			({ icon, label, value }) => `
    <div class="col-6">
      <div class="detail-pill">
        <i class="bi ${icon}"></i>
        <div>
          <div class="d-label">${label}</div>
          <div class="d-value">${value}</div>
        </div>
      </div>
    </div>
  `,
		)
		.join("");
}

// ── Render FORECAST cards (days 1–4) ─────────────────────────────────────
function renderForecast(data) {
	const d = data.daily;
	const html = [];

	// Skip index 0 (today), take next 4
	for (let i = 1; i <= 4; i++) {
		const info = wmoInfo(d.weathercode[i]);
		const fmt = formatDate(d.time[i]);
		const rain = d.precipitation_probability_max[i] ?? 0;

		html.push(`
      <div class="col-6 col-md-3">
        <div class="glass-card forecast-card h-100">
          <div class="forecast-day">${fmt.short}</div>
          <div class="forecast-date">${fmt.date}</div>
          <span class="forecast-icon">${info.icon}</span>
          <div>
            <span class="forecast-temp-max">${Math.round(d.temperature_2m_max[i])}°</span>
            <span class="forecast-temp-min">${Math.round(d.temperature_2m_min[i])}°</span>
          </div>
          <div class="forecast-desc">${info.label}</div>
          ${rain > 0 ? `<div class="rain-badge"><i class="bi bi-droplet-fill"></i>${rain}%</div>` : ""}
        </div>
      </div>
    `);
	}

	$("forecast-cards").innerHTML = html.join("");
}

// ── Main app flow ─────────────────────────────────────────────────────────
async function loadWeather(lat, lon) {
	showLoading();

	try {
		const [city, data] = await Promise.all([getCityName(lat, lon), fetchWeather(lat, lon)]);

		locationName.textContent = city;
		renderToday(data);
		renderForecast(data);
		showWeather();
	} catch (err) {
		console.error(err);
		showError("Could not load weather data. Please try again.");
	}
}

function geolocate() {
	showLoading();
	locationName.textContent = "Detecting location…";

	if (!navigator.geolocation) {
		// Fallback: New York City
		loadWeather(40.7128, -74.006);
		return;
	}

	navigator.geolocation.getCurrentPosition(
		(pos) => loadWeather(pos.coords.latitude, pos.coords.longitude),
		() => {
			// Permission denied – use NYC as fallback
			locationName.textContent = "New York, NY (default)";
			loadWeather(40.7128, -74.006);
		},
	);
}

// ── Refresh button ────────────────────────────────────────────────────────
$("refresh-btn").addEventListener("click", geolocate);

// ── Boot ──────────────────────────────────────────────────────────────────
geolocate();
