# World Weather Explorer

An interactive weather app combining a **click-to-explore world map** (powered by Leaflet) with a **classic city search console**, dark/light map theming, and a **Vercel Serverless Function** proxy that keeps the OpenWeatherMap API key off the client.

Try it at: https://first-project-osu4fr0mw-tanisha-9.vercel.app/

## Architecture

```mermaid
flowchart LR
  UI[Browser: Leaflet Map + Search HUD] -->|/api/weather| FN[Vercel Serverless Function]
  FN -->|OPENWEATHER_API_KEY| OWM[OpenWeatherMap API]
```

## Features
- **Interactive World Map Explorer:** Click any point on the globe to drop a pin, fly to the location, and inspect live weather + 5-day forecast.
- **Classic Search Console:** Search by city name (with Enter-key support), use browser geolocation, or click recent search chips saved in `localStorage`.
- **Explorer Score & Surprise Mode:** Track unique discovered places and teleport to a random global city with the **Surprise Me** button.
- **Light & Dark Mode:** Switches both the glassmorphism UI and the underlying Leaflet basemap tiles (CartoDB Dark Matter / Positron).
- **°C / °F Unit Toggle:** Instant client-side temperature conversion without extra API calls.
- **Secure API Handling:** All upstream requests go through `/api/weather` using server-side environment variables.

## Preview

| Dark Mode Explorer | Light Mode & Search |
| --- | --- |
| ![Dark Mode Explorer](./assets/dark_mode.png) | ![Light Mode & Search](./assets/light_mode.png) |
