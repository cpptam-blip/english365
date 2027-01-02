/* Đồng bộ trạng thái app với Supabase (bảng public.app_state).
   Dùng: SBSYNC.init({ app, getData, onRemote, onUser, onReady, label }) ; gọi SBSYNC.push() mỗi khi dữ liệu đổi.
   Bản web bắt buộc đăng nhập; quyền lấy từ app_members + app_roles, mỗi người học một bản ghi riêng. Chạy trong Claude thì chỉ lưu trên máy. */
(function () {
  const C = window.PMO_CONFIG || window.APP_CONFIG || {};
  const cid = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let sb = null, opt = null, scope = null, canWrite = false, timer = null, ready = false, email = "", lastAt = null, statusText = "", ME = null, at = 0, writing = 0;
  const PERMS = { view: "Vào học và lưu tiến độ", kids: "Thấy phần Kids", users: "Người dùng và vai trò" };
  const can = p => !!ME && ME.perms.includes(p);
  const toast = m => { let t = document.getElementById("sbt"); if (!t) { t = document.createElement("div"); t.id = "sbt"; } const open = [...document.querySelectorAll("dialog[open]")].pop(); (open || document.body).append(t); t.textContent = m; t.style.display = "block"; clearTimeout(t._t); t._t = setTimeout(() => t.style.display = "none", 3500); };
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function css() {
    const s = document.createElement("style");
    s.textContent = `#sbx{position:relative;font-size:15px}#sbx:not(#sbhost #sbx){position:fixed;right:12px;bottom:12px;z-index:9999}
#sbx .chip{border:0;background:none;padding:0 10px;display:flex;gap:9px;align-items:center;min-height:44px;font-size:15px;font-weight:400;color:var(--mute)}#sbx .chip:hover{background:var(--soft)}
#sbx .dot{width:9px;height:9px;border-radius:50%;background:var(--edge)}#sbx .dot.ok{background:var(--teal)}#sbx .dot.wait{background:light-dark(#b26a00,#f0b45b)}#sbx .dot.err{background:var(--red)}
#sbx .pn{position:absolute;right:0;top:52px;z-index:40;width:min(340px,calc(100vw - 28px));background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px;box-shadow:0 14px 34px rgb(10 20 30/.2);display:none;overflow-wrap:anywhere}#sbx:not(#sbhost #sbx) .pn{top:auto;bottom:52px}
#sbx .pn.open{display:block}#sbx .ac{margin-top:14px;display:grid;gap:8px}
#sbx .m{color:var(--mute);margin:4px 0 0}
@media(max-width:640px){#sbx .chip{padding:0 4px}#sbx .chip time,#sbx .chip .lg{display:none}}
#sbt{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:12px 18px;border-radius:10px;font-weight:500;z-index:9999;display:none;max-width:92vw}`;
    document.head.appendChild(s);
  }
  function ui() {
    let el = document.getElementById("sbx");
    if (!el) { css(); el = document.createElement("div"); el.id = "sbx"; (document.getElementById("sbhost") || document.body).appendChild(el); el.addEventListener("click", onClick);
      document.addEventListener("click", e => { if (!e.target.closest("#sbx")) el.querySelector(".pn").classList.remove("open"); });
      document.addEventListener("keydown", e => { if (e.key === "Escape") el.querySelector(".pn").classList.remove("open"); }); }
    const st = !sb ? "" : !email ? "off" : !scope ? "err" : canWrite ? (timer ? "wait" : "ok") : "ok";
    const label = !email ? "Đăng nhập để đồng bộ" : !scope ? "Chưa được cấp quyền" : timer ? "Đang lưu…" : (canWrite ? "Đã đồng bộ" : "Chỉ xem");
    const open = el.querySelector(".pn")?.classList.contains("open");
    el.innerHTML = `<div class="pn${open ? " open" : ""}"><b>${esc(email)}</b>${ME ? `<p class="m">${esc(ME.roleName)}</p>` : ""}<p class="m">${esc(statusText || (canWrite ? "Dữ liệu được lưu lên máy chủ và đồng bộ giữa các máy." : "Tài khoản chỉ có quyền xem."))}</p><div class="ac">${can("users") ? '<button data-a="users">Người dùng và vai trò</button>' : ""}<button data-a="pw">Đổi mật khẩu</button><button data-a="out">Đăng xuất</button></div></div>
      <button class="chip" data-a="tog" aria-expanded="${!!open}"><span class="dot ${st}"></span>${esc(label)}${email && scope && !timer && lastAt ? `<time>${lastAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time>` : ""}</button>`;
  }
  function onClick(e) {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "tog") { const o = document.querySelector("#sbx .pn").classList.toggle("open"); document.querySelector("#sbx .chip").setAttribute("aria-expanded", o); }
    if (a === "users") { location.hash = "users"; document.querySelector("#sbx .pn").classList.remove("open"); }
    if (a === "pw") ACCESS.password(sb, email, false, toast);
    if (a === "out") (timer ? (clearTimeout(timer), write()) : Promise.resolve()).then(() => sb.auth.signOut({ scope: "local" })).then(() => location.reload());
  }
  async function pull(first) {
    const { data, error } = await sb.from("app_state").select("data,updated_at").eq("app", opt.app).eq("scope", scope).maybeSingle();
    if (error) throw new Error("Không đọc được dữ liệu. Kiểm tra mạng rồi thử lại.");
    if (data && data.data) { at = +new Date(data.updated_at); ready = true; opt.onRemote(data.data, !!first); lastAt = new Date(); }
    else if (canWrite) await write();
    ready = true; ui();
  }
  async function write() {
    timer = null;
    if (!canWrite) return;
    const d = Object.assign({}, opt.getData(), { _cid: cid });
    const now = new Date(), old = at; at = +now; writing++;
    const { error } = await sb.from("app_state").upsert({ app: opt.app, scope, data: d, updated_at: now.toISOString() });
    writing--; if (error && at === +now) at = old;
    if (error) statusText = "Không lưu được: " + error.message; else { statusText = ""; lastAt = new Date(); }
    ui();
  }
  // Tải lại nếu máy chủ có bản khác bản đang giữ trên máy này
  async function refresh() {
    if (!ready || writing) return;
    try {
      const { data } = await sb.from("app_state").select("updated_at").eq("app", opt.app).eq("scope", scope).maybeSingle();
      if (data && !writing && +new Date(data.updated_at) !== at) await pull(false);
    } catch (e) { console.error(e); }
  }
  function push() {
    if (!ready || !canWrite) return;
    clearTimeout(timer); timer = setTimeout(write, 1500); ui();
  }
  async function init(o) {
    opt = o;
    if (window.claude || !window.supabase || !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY) return;
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { ACCESS.login(ACCESS.gate(), sb, "Đăng nhập " + (o.label || "")); return; }
    const box = (h, p, b) => { const g = ACCESS.gate(`<div class="ax-in"><h1>${esc(h)}</h1>${p ? `<p>${esc(p)}</p>` : ""}${b ? `<button class="ax-b p">${esc(b)}</button>` : ""}</div>`); return g.querySelector("button"); };
    box("Đang tải dữ liệu…");
    email = session.user.email || "";
    try {
      ME = await ACCESS.me(sb, o.app, "app_members", email);
      if (!ME || !can("view")) { box("Chưa được cấp quyền", email + " chưa có trong danh sách người dùng. Liên hệ quản trị để được thêm.", "Đăng nhập email khác").onclick = () => sb.auth.signOut({ scope: "local" }).then(() => location.reload()); return; }
      scope = session.user.id; canWrite = true; o.onUser && o.onUser(scope);
      await pull(true);
    } catch (e) { scope = null; box("Không tải được dữ liệu", e.message, "Thử lại").onclick = () => location.reload(); return; }
    document.querySelector(".ax-gate")?.remove(); ui(); o.onReady && o.onReady(); ACCESS.askFirst(sb, session, toast);
    sb.channel("app_state_" + o.app).on("postgres_changes", { event: "*", schema: "public", table: "app_state", filter: "app=eq." + o.app }, p => {
      const r = p.new; if (!r || r.scope !== scope) return;
      if (!r.data) return refresh();   // bản ghi quá 1 MB: Supabase chỉ báo có thay đổi, không gửi nội dung
      if (r.data._cid === cid) return;
      at = +new Date(r.updated_at); opt.onRemote(r.data, false); lastAt = new Date(); ui();
    }).subscribe();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });   // mở lại máy hoặc tab: lấy bản mới trước khi sửa
    addEventListener("beforeunload", () => { if (timer) write(); });
  }
  const settings = (el, tab) => ACCESS.settings(el, tab, { sb, app: opt.app, table: "app_members", me: email, role: ME.role, perms: PERMS, toast });
  window.SBSYNC = { init, push, can, settings, get on() { return !!scope; } };
})();
