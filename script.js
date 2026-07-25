const API_KEY = "906e0f684c1831605576eec5d52cdbe8"; // Your API Key
const BASE_URL = "https://api.openweathermap.org/data/2.5";
const MAX_RECENT_SEARCHES = 5;

// Global State
let currentUnit = "C"; // 'C' or 'F'
let cachedCurrentData = null;
let cachedForecastList = null;

// DOM Elements
const searchInput = document.getElementById("city");
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");
const weatherContainer = document.getElementById("weather");
const recentSearchesContainer = document.getElementById("recentSearches");
const unitCelsiusBtn = document.getElementById("unitCelsius");
const unitFahrenheitBtn = document.getElementById("unitFahrenheit");

/* ==========================================================================
   1. UNIT CONVERSIONS & TOGGLING
   ========================================================================== */
function celsiusToFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function formatTemp(celsiusTemp) {
  const roundedC = Math.round(celsiusTemp);
  return currentUnit === "C" ? `${roundedC}°C` : `${celsiusToFahrenheit(celsiusTemp)}°F`;
}

function setUnit(unit) {
  if (currentUnit === unit) return;
  currentUnit = unit;

  unitCelsiusBtn.classList.toggle("active", unit === "C");
  unitFahrenheitBtn.classList.toggle("active", unit === "F");

  // Re-render immediately from cache
  if (cachedCurrentData && cachedForecastList) {
    renderCurrentWeather(cachedCurrentData);
    renderForecast(cachedForecastList);
  }
}

/* ==========================================================================
   2. DYNAMIC BACKGROUND THEMING
   ========================================================================== */
function updateThemeBackground(weatherCondition) {
  const body = document.body;
  body.className = ""; // Reset existing theme classes

  const condition = weatherCondition.toLowerCase();
  if (condition.includes("clear")) body.classList.add("theme-clear");
  else if (condition.includes("cloud")) body.classList.add("theme-clouds");
  else if (condition.includes("rain") || condition.includes("drizzle")) body.classList.add("theme-rain");
  else if (condition.includes("snow")) body.classList.add("theme-snow");
  else if (condition.includes("thunderstorm")) body.classList.add("theme-thunderstorm");
}

/* ==========================================================================
   3. LOCAL STORAGE RECENT SEARCHES
   ========================================================================== */
function getRecentSearches() {
  const saved = localStorage.getItem("weather_recent_cities");
  return saved ? JSON.parse(saved) : [];
}

function saveRecentSearch(city) {
  let searches = getRecentSearches();
  const formattedCity = city.charAt(0).toUpperCase() + city.slice(1).toLowerCase();
  searches = searches.filter(c => c.toLowerCase() !== formattedCity.toLowerCase());

  searches.unshift(formattedCity);
  if (searches.length > MAX_RECENT_SEARCHES) searches.pop();

  localStorage.setItem("weather_recent_cities", JSON.stringify(searches));
  renderRecentSearches();
}

function clearRecentSearches() {
  localStorage.removeItem("weather_recent_cities");
  renderRecentSearches();
}

function renderRecentSearches() {
  const searches = getRecentSearches();
  if (searches.length === 0) {
    recentSearchesContainer.innerHTML = "";
    return;
  }

  const chipsHTML = searches
    .map(city => `<button class="chip" onclick="fetchWeatherDataByCity('${city}')">${city}</button>`)
    .join("");

  recentSearchesContainer.innerHTML = `
    ${chipsHTML}
    <button class="clear-btn" id="clearHistoryBtn">Clear</button>
  `;

  document.getElementById("clearHistoryBtn").addEventListener("click", clearRecentSearches);
}

/* ==========================================================================
   4. GEOLOCATION HANDLER
   ========================================================================== */
function getUserLocation() {
  if (!navigator.geolocation) {
    renderError("Geolocation is not supported by your browser.");
    return;
  }

  showLoadingState();

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      fetchWeatherDataByCoords(latitude, longitude);
    },
    (error) => {
      let msg = "Unable to retrieve location.";
      if (error.code === error.PERMISSION_DENIED) {
        msg = "Location access denied. Type a city name to search.";
      }
      renderError(msg);
    }
  );
}

/* ==========================================================================
   5. FETCH CONTROLLERS
   ========================================================================== */
async function fetchWeatherDataByCity(cityName) {
  const query = cityName.trim();
  if (!query) return;
  fetchWeatherData(`${BASE_URL}/weather?q=${encodeURIComponent(query)}&appid=${API_KEY}&units=metric`,
                   `${BASE_URL}/forecast?q=${encodeURIComponent(query)}&appid=${API_KEY}&units=metric`);
}

async function fetchWeatherDataByCoords(lat, lon) {
  fetchWeatherData(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`,
                   `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
}

async function fetchWeatherData(currentUrl, forecastUrl) {
  try {
    showLoadingState();

    const [currentRes, forecastRes] = await Promise.all([
      fetch(currentUrl),
      fetch(forecastUrl)
    ]);

    if (!currentRes.ok) {
      if (currentRes.status === 404) throw new Error("City not found. Please check spelling.");
      throw new Error(`Server error: ${currentRes.status}`);
    }

    const currentData = await currentRes.json();
    const forecastData = await forecastRes.json();

    // Cache responses in memory
    cachedCurrentData = currentData;
    cachedForecastList = forecastData.list;

    saveRecentSearch(currentData.name);
    updateThemeBackground(currentData.weather[0].main);

    renderCurrentWeather(currentData);
    renderForecast(forecastData.list);

  } catch (err) {
    renderError(err.message);
  }
}

/* ==========================================================================
   6. UI RENDERING FUNCTIONS
   ========================================================================== */
function showLoadingState() {
  weatherContainer.innerHTML = `<div class="spinner">⏳ Fetching weather data...</div>`;
}

function renderError(message) {
  weatherContainer.innerHTML = `<p class="error-msg">⚠️ ${message}</p>`;
}

function getFormattedLocalTime(timezoneOffset) {
  const utcDate = new Date();
  const utcTimestamp = utcDate.getTime() + utcDate.getTimezoneOffset() * 60000;
  const localDate = new Date(utcTimestamp + timezoneOffset * 1000);

  return localDate.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderCurrentWeather(data) {
  const { name, main, wind, weather, timezone } = data;
  const iconCode = weather[0].icon;
  const localTimeString = getFormattedLocalTime(timezone);

  weatherContainer.innerHTML = `
    <h2>${name}</h2>
    <p class="local-time">🕒 ${localTimeString}</p>
    <img class="weather-icon" src="https://openweathermap.org/img/wn/${iconCode}@2x.png" alt="${weather[0].description}">
    <p class="temp">${formatTemp(main.temp)}</p>
    <p class="desc">${weather[0].description}</p>
    <div class="details">
      <span>💧 Humidity: ${main.humidity}%</span>
      <span>🌬️ Wind: ${wind.speed} m/s</span>
    </div>
  `;
}

function renderForecast(forecastList) {
  const dailyForecasts = forecastList.filter(item => item.dt_txt.includes("12:00:00"));

  const forecastHTML = dailyForecasts.map(day => {
    const date = new Date(day.dt * 1000).toLocaleDateString("en-US", { weekday: "short" });
    return `
      <div class="forecast-day">
        <span>${date}</span>
        <img src="https://openweathermap.org/img/wn/${day.weather[0].icon}.png" alt="${day.weather[0].description}">
        <span>${formatTemp(day.main.temp)}</span>
      </div>
    `;
  }).join("");

  weatherContainer.innerHTML += `
    <div class="forecast-section">
      <h3>5-Day Forecast</h3>
      <div class="forecast-grid">${forecastHTML}</div>
    </div>
  `;
}

/* ==========================================================================
   7. EVENT LISTENERS & INITIALIZATION
   ========================================================================== */
searchBtn.addEventListener("click", () => fetchWeatherDataByCity(searchInput.value));
locationBtn.addEventListener("click", getUserLocation);
searchInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") fetchWeatherDataByCity(searchInput.value);
});

unitCelsiusBtn.addEventListener("click", () => setUnit("C"));
unitFahrenheitBtn.addEventListener("click", () => setUnit("F"));

// INITIAL LOAD
renderRecentSearches();
getUserLocation();