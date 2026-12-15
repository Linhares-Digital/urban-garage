const ALLOWED_TIMES = new Set(["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"]);
const ACTIVE_STATUSES = ["pending", "confirmed"];

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = env.ALLOWED_ORIGIN || "*";
  const allowOrigin = allowed === "*" || origin === allowed ? (allowed === "*" ? "*" : origin) : "null";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(request, env) },
  });
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function handleAvailability(request, env) {
  const date = new URL(request.url).searchParams.get("date") || "";
  if (!validDate(date)) return json({ error: "Informe uma data válida no formato AAAA-MM-DD." }, 400, request, env);
  const { results } = await env.DB.prepare(
    "SELECT time FROM bookings WHERE booking_date = ? AND status IN ('pending', 'confirmed')"
  ).bind(date).all();
  return json({ date, bookedTimes: results.map((row) => row.time), availableTimes: [...ALLOWED_TIMES].filter((time) => !results.some((row) => row.time === time)) }, 200, request, env);
}

async function createBooking(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Corpo JSON inválido." }, 400, request, env); }

  const fields = ["name", "phone", "vehicle", "service", "date", "time"];
  for (const field of fields) {
    if (typeof body[field] !== "string" || !body[field].trim()) {
      return json({ error: `O campo ${field} é obrigatório.` }, 422, request, env);
    }
  }
  const limits = { name: 100, phone: 30, vehicle: 100, service: 100, notes: 1000 };
  for (const [field, max] of Object.entries(limits)) {
    if (typeof body[field] === "string" && body[field].trim().length > max) {
      return json({ error: `O campo ${field} excede o limite permitido.` }, 422, request, env);
    }
  }
  if (!validDate(body.date) || body.date < new Date().toISOString().slice(0, 10)) {
    return json({ error: "Escolha uma data válida a partir de hoje." }, 422, request, env);
  }
  if (!ALLOWED_TIMES.has(body.time)) return json({ error: "Horário não permitido." }, 422, request, env);

  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      "INSERT INTO bookings (id, name, phone, vehicle, service, booking_date, time, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', datetime('now'))"
    ).bind(id, body.name.trim(), body.phone.trim(), body.vehicle.trim(), body.service.trim(), body.date, body.time, (body.notes || "").trim()).run();
    return json({ ok: true, id, status: "pending", message: "Solicitação recebida. Aguarde a confirmação da equipe." }, 201, request, env);
  } catch (error) {
    if (String(error).toLowerCase().includes("unique")) {
      return json({ error: "Esse horário acabou de ser solicitado. Escolha outro horário." }, 409, request, env);
    }
    console.error("booking_insert_failed", error);
    return json({ error: "Não foi possível registrar a solicitação agora." }, 500, request, env);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/health" && request.method === "GET") return json({ ok: true, service: "urban-garage-api" }, 200, request, env);
      if (url.pathname === "/api/availability" && request.method === "GET") return await handleAvailability(request, env);
      if (url.pathname === "/api/bookings" && request.method === "POST") return await createBooking(request, env);
      return json({ error: "Rota não encontrada." }, 404, request, env);
    } catch (error) {
      console.error("api_error", error);
      return json({ error: "Erro interno da API." }, 500, request, env);
    }
  },
};
