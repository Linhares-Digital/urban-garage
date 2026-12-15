const ALLOWED_TIMES = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"];
const ACTIVE_STATUSES = ["pending", "confirmed"];
const SESSION_TTL = 60 * 60 * 12;

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = env.ALLOWED_ORIGIN || "https://urban-garage-yl-sites.vercel.app";
  const allowOrigin = origin === allowed ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
function json(data, status, request, env, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    ...corsHeaders(request, env), ...extra,
  }});
}
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const d = new Date(value + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function cookie(request) {
  return (request.headers.get("Cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith("ug_admin="))?.slice(9) || "";
}
async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function adminSession(request, env) {
  const token = cookie(request);
  if (!token) return null;
  const row = await env.DB.prepare("SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?").bind(await hash(token)).first();
  if (!row || row.expires_at <= Math.floor(Date.now() / 1000)) return null;
  return row;
}
function sessionCookie(value, maxAge) {
  return `ug_admin=${value}; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=${maxAge}`;
}
async function requireAdmin(request, env) {
  const session = await adminSession(request, env);
  return session ? null : json({ error: "Sessão expirada. Entre novamente." }, 401, request, env);
}
async function availability(date, env) {
  const [bookings, blocked] = await Promise.all([
    env.DB.prepare("SELECT time FROM bookings WHERE booking_date = ? AND status IN ('pending','confirmed')").bind(date).all(),
    env.DB.prepare("SELECT time FROM blocked_slots WHERE blocked_date = ?").bind(date).all(),
  ]);
  const unavailable = new Set([...bookings.results, ...blocked.results].map(r => r.time));
  return { date, bookedTimes: bookings.results.map(r => r.time), blockedTimes: blocked.results.map(r => r.time), availableTimes: ALLOWED_TIMES.filter(t => !unavailable.has(t)) };
}
async function createBooking(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Corpo JSON inválido." }, 400, request, env); }
  for (const field of ["name", "phone", "vehicle", "service", "date", "time"]) {
    if (typeof body[field] !== "string" || !body[field].trim()) return json({ error: `O campo ${field} é obrigatório.` }, 422, request, env);
  }
  const limits = { name: 100, phone: 30, vehicle: 100, service: 100, notes: 1000 };
  for (const [field, max] of Object.entries(limits)) if (typeof body[field] === "string" && body[field].trim().length > max) return json({ error: `O campo ${field} excede o limite permitido.` }, 422, request, env);
  if (!validDate(body.date) || body.date < new Date().toISOString().slice(0, 10)) return json({ error: "Escolha uma data válida a partir de hoje." }, 422, request, env);
  if (!ALLOWED_TIMES.includes(body.time)) return json({ error: "Horário não permitido." }, 422, request, env);
  const id = crypto.randomUUID();
  try {
    const blocked = await env.DB.prepare("SELECT 1 FROM blocked_slots WHERE blocked_date=? AND time=?").bind(body.date, body.time).first();
    if (blocked) return json({ error: "Esse horário está indisponível. Escolha outro." }, 409, request, env);
    await env.DB.prepare("INSERT INTO bookings (id,name,phone,vehicle,service,booking_date,time,notes,status,created_at) VALUES (?,?,?,?,?,?,?,?,'pending',datetime('now'))")
      .bind(id, body.name.trim(), body.phone.trim(), body.vehicle.trim(), body.service.trim(), body.date, body.time, (body.notes || "").trim()).run();
    return json({ ok: true, id, status: "pending", message: "Solicitação recebida. Aguarde a confirmação da equipe." }, 201, request, env);
  } catch (error) {
    if (String(error).toLowerCase().includes("unique")) return json({ error: "Esse horário acabou de ser solicitado. Escolha outro horário." }, 409, request, env);
    console.error("booking_insert_failed", error);
    return json({ error: "Não foi possível registrar a solicitação agora." }, 500, request, env);
  }
}
async function adminApi(request, env, url) {
  const path = url.pathname;
  if (path === "/api/admin/login" && request.method === "POST") {
    if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return json({ error: "O acesso administrativo ainda não foi configurado." }, 503, request, env);
    let body; try { body = await request.json(); } catch { return json({ error: "Dados inválidos." }, 400, request, env); }
    const suppliedEmail = String(body.email || "").trim().toLowerCase();
    const expectedEmail = String(env.ADMIN_EMAIL).trim().toLowerCase();
    const supplied = String(body.password || "");
    const expected = String(env.ADMIN_PASSWORD);
    const [a,b] = [new TextEncoder().encode(supplied), new TextEncoder().encode(expected)];
    let diff = a.length ^ b.length;
    for (let i=0;i<Math.max(a.length,b.length);i++) diff |= (a[i] || 0) ^ (b[i] || 0);
    if (diff !== 0 || suppliedEmail !== expectedEmail) return json({ error: "E-mail ou senha incorretos." }, 401, request, env);
    const token = [...crypto.getRandomValues(new Uint8Array(32))].map(v => v.toString(16).padStart(2,"0")).join("");
    const expires = Math.floor(Date.now()/1000) + SESSION_TTL;
    await env.DB.prepare("INSERT INTO admin_sessions (token_hash,expires_at,created_at) VALUES (?,?,datetime('now'))").bind(await hash(token),expires).run();
    return json({ ok:true, expiresAt:expires },200,request,env,{"Set-Cookie":sessionCookie(token,SESSION_TTL)});
  }
  if (path === "/api/admin/logout" && request.method === "POST") {
    const token = cookie(request);
    if (token) await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(await hash(token)).run();
    return json({ok:true},200,request,env,{"Set-Cookie":sessionCookie("",0)});
  }
  if (path === "/api/admin/session" && request.method === "GET") {
    const session = await adminSession(request,env);
    return json({authenticated:!!session,expiresAt:session?.expires_at || null},200,request,env);
  }
  const denied = await requireAdmin(request,env);
  if (denied) return denied;
  if (path === "/api/admin/bookings" && request.method === "GET") {
    const from = url.searchParams.get("from") || new Date().toISOString().slice(0,10);
    const to = url.searchParams.get("to") || "2099-12-31";
    if (!validDate(from) || !validDate(to) || from > to) return json({error:"Período inválido."},400,request,env);
    const {results} = await env.DB.prepare("SELECT id,name,phone,vehicle,service,booking_date AS date,time,notes,status,created_at AS createdAt FROM bookings WHERE booking_date BETWEEN ? AND ? ORDER BY booking_date,time").bind(from,to).all();
    return json({bookings:results},200,request,env);
  }
  if (path === "/api/admin/customers" && request.method === "GET") {
    const q = (url.searchParams.get("q") || "").trim().slice(0,80);
    const {results} = await env.DB.prepare("SELECT phone, name, vehicle, COUNT(*) AS visits, MAX(booking_date) AS lastVisit, GROUP_CONCAT(DISTINCT service) AS services, GROUP_CONCAT(booking_date || ' — ' || service, ' | ') AS history FROM bookings WHERE status != 'cancelled' AND (name LIKE ? OR phone LIKE ?) GROUP BY phone ORDER BY lastVisit DESC LIMIT 200").bind(`%${q}%`,`%${q}%`).all();
    return json({customers:results},200,request,env);
  }
  if (path === "/api/admin/blocked" && request.method === "GET") {
    const date = url.searchParams.get("date") || "";
    if (!validDate(date)) return json({error:"Data inválida."},400,request,env);
    const {results} = await env.DB.prepare("SELECT id,blocked_date AS date,time,reason FROM blocked_slots WHERE blocked_date=? ORDER BY time").bind(date).all();
    return json({blocked:results},200,request,env);
  }
  if (path === "/api/admin/blocked" && request.method === "POST") {
    let body; try { body=await request.json(); } catch { return json({error:"Dados inválidos."},400,request,env); }
    if (!validDate(body.date) || !ALLOWED_TIMES.includes(body.time)) return json({error:"Data ou horário inválido."},422,request,env);
    const occupied = await env.DB.prepare("SELECT 1 FROM bookings WHERE booking_date=? AND time=? AND status IN ('pending','confirmed')").bind(body.date,body.time).first();
    if (occupied) return json({error:"Existe um agendamento ativo nesse horário. Cancele ou reagende antes de bloqueá-lo."},409,request,env);
    const id=crypto.randomUUID();
    try { await env.DB.prepare("INSERT INTO blocked_slots (id,blocked_date,time,reason,created_at) VALUES (?,?,?,?,datetime('now'))").bind(id,body.date,body.time,String(body.reason||"Bloqueio administrativo").slice(0,120)).run(); }
    catch { return json({error:"Esse horário já está bloqueado."},409,request,env); }
    return json({ok:true,id},201,request,env);
  }
  const blockedMatch = path.match(/^\/api\/admin\/blocked\/([a-f0-9-]+)$/);
  if (blockedMatch && request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM blocked_slots WHERE id=?").bind(blockedMatch[1]).run();
    return json({ok:true},200,request,env);
  }
  const bookingMatch = path.match(/^\/api\/admin\/bookings\/([a-f0-9-]+)$/);
  if (bookingMatch && request.method === "PATCH") {
    let body; try { body=await request.json(); } catch { return json({error:"Dados inválidos."},400,request,env); }
    const current = await env.DB.prepare("SELECT id FROM bookings WHERE id=?").bind(bookingMatch[1]).first();
    if (!current) return json({error:"Agendamento não encontrado."},404,request,env);
    const fields=[], values=[];
    if (body.status !== undefined) {
      if (!["pending","confirmed","completed","cancelled"].includes(body.status)) return json({error:"Status inválido."},422,request,env);
      fields.push("status=?"); values.push(body.status);
    }
    if (body.date !== undefined || body.time !== undefined) {
      if (!validDate(body.date) || !ALLOWED_TIMES.includes(body.time)) return json({error:"Nova data ou horário inválido."},422,request,env);
      const blocked = await env.DB.prepare("SELECT 1 FROM blocked_slots WHERE blocked_date=? AND time=?").bind(body.date,body.time).first();
      if (blocked) return json({error:"O horário escolhido está bloqueado."},409,request,env);
      fields.push("booking_date=?","time=?"); values.push(body.date,body.time);
    }
    if (body.notes !== undefined) { fields.push("notes=?"); values.push(String(body.notes).slice(0,1000)); }
    if (!fields.length) return json({error:"Nenhuma alteração enviada."},400,request,env);
    values.push(bookingMatch[1]);
    try { await env.DB.prepare(`UPDATE bookings SET ${fields.join(",")} WHERE id=?`).bind(...values).run(); }
    catch (error) { if (String(error).toLowerCase().includes("unique")) return json({error:"Já existe outro agendamento ativo nesse horário."},409,request,env); throw error; }
    return json({ok:true},200,request,env);
  }
  return json({error:"Rota administrativa não encontrada."},404,request,env);
}
export default {
  async fetch(request,env) {
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:corsHeaders(request,env)});
    const url=new URL(request.url);
    try {
      if (url.pathname === "/api/health" && request.method === "GET") return json({ok:true,service:"urban-garage-api"},200,request,env);
      if (url.pathname === "/api/availability" && request.method === "GET") {
        const date=url.searchParams.get("date")||"";
        if (!validDate(date)) return json({error:"Informe uma data válida no formato AAAA-MM-DD."},400,request,env);
        return json(await availability(date,env),200,request,env);
      }
      if (url.pathname === "/api/bookings" && request.method === "POST") return await createBooking(request,env);
      if (url.pathname.startsWith("/api/admin/")) return await adminApi(request,env,url);
      return json({error:"Rota não encontrada."},404,request,env);
    } catch(error) { console.error("api_error",error); return json({error:"Erro interno da API."},500,request,env); }
  },
};
