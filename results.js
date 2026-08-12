// ============================================================================
// PROXY SEGURO HACIA API-FOOTBALL (api-sports.io)
// ============================================================================
// Esta función corre en el servidor de Vercel (nunca en el navegador del
// usuario), así que la API key queda oculta: se lee desde una variable de
// entorno de Vercel, nunca desde el código que se descarga al navegador.
//
// CÓMO CONFIGURARLA:
//   1. Creá una cuenta gratis en https://dashboard.api-football.com
//   2. Copiá tu API key (plan gratuito: 100 consultas/día, para siempre).
//   3. En Vercel: tu proyecto → Settings → Environment Variables
//      → Agregá una variable llamada  APIFOOTBALL_KEY  con tu key como valor.
//   4. Volvé a desplegar el proyecto (Vercel → Deployments → Redeploy).
//
// La app llama a esta función así (mismo dominio, sin problemas de CORS):
//   /api/results?endpoint=fixtures&league=13&season=2026&from=2026-08-11&to=2026-08-13
//   /api/results?endpoint=leagues&search=libertadores
//   /api/results?endpoint=status
// ============================================================================

const ALLOWED_ENDPOINTS = ["fixtures", "leagues", "status", "teams"];

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") { res.status(200).end(); return; }

  const API_KEY = process.env.APIFOOTBALL_KEY;
  if (!API_KEY) {
    res.status(500).json({ error: "Falta configurar la variable de entorno APIFOOTBALL_KEY en Vercel (Settings → Environment Variables)." });
    return;
  }

  const { endpoint, ...rest } = req.query || {};
  const ep = (Array.isArray(endpoint) ? endpoint[0] : endpoint) || "fixtures";
  if (!ALLOWED_ENDPOINTS.includes(ep)) {
    res.status(400).json({ error: `Endpoint no permitido: ${ep}. Permitidos: ${ALLOWED_ENDPOINTS.join(", ")}` });
    return;
  }

  const params = new URLSearchParams();
  Object.entries(rest).forEach(([k, v]) => {
    if (v == null) return;
    params.set(k, Array.isArray(v) ? v[0] : String(v));
  });

  try {
    const upstream = await fetch(`https://v3.football.api-sports.io/${ep}?${params.toString()}`, {
      headers: { "x-apisports-key": API_KEY }
    });
    const data = await upstream.json();
    // Cachea 2 minutos en el borde de Vercel para no gastar cupo de más si
    // varias personas abren la app al mismo tiempo.
    res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
    res.status(upstream.status).json(data);
  } catch (e) {
    res.status(500).json({ error: "Error consultando API-Football", detail: String(e) });
  }
};
