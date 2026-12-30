export default async function handler(req, res) {
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ message: "Server missing OPENWEATHER_API_KEY" });
  }

  const type = req.query.type === "forecast" ? "forecast" : "weather";
  const { q, lat, lon } = req.query;

  const params = new URLSearchParams({ appid: apiKey, units: "metric" });
  if (typeof q === "string" && q.trim()) {
    params.set("q", q.trim());
  } else if (lat && lon) {
    params.set("lat", String(lat));
    params.set("lon", String(lon));
  } else {
    return res.status(400).json({ message: "Provide either city (q) or coordinates (lat, lon)." });
  }

  const upstreamUrl = `https://api.openweathermap.org/data/2.5/${type}?${params.toString()}`;

  try {
    const upstream = await fetch(upstreamUrl);
    const data = await upstream.json();
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    return res.status(upstream.status).json(data);
  } catch {
    return res.status(502).json({ message: "Failed to reach weather provider." });
  }
}
