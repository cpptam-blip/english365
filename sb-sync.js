/* Đồng bộ trạng thái app với Supabase (bảng public.app_state).
   Dùng: SBSYNC.init({ app, perUser, getData, onRemote, label }) ; gọi SBSYNC.push() mỗi khi dữ liệu đổi.
   Không đăng nhập thì app vẫn chạy như cũ, chỉ lưu trên máy. */
(function () {
  const C = window.PMO_CONFIG || window.APP_CONFIG || {};
  const cid = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let sb = null, opt = null, scope = null, canWrite = false, timer = null, ready = false, email = "", lastAt = null, statusText = "";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function css() {
    const s = document.createElement("style");
    s.textContent = `#sbx{position:relative;font-size:15px}#sbx:not(#sbhost #sbx){position:fixed;right:12px;bottom:12px;z-index:9999}
#sbx .chip{border:0;background:none;padding:0 10px;display:flex;gap:9px;align-items:center;min-height:44px;font-size:15px;font-weight:400;color:var(--mute)}#sbx .chip:hover{background:var(--soft)}
#sbx .dot{width:9px;height:9px;border-radius:50%;background:var(--edge)}#sbx .dot.ok{background:var(--teal)}#sbx .dot.wait{background:light-dark(#b26a00,#f0b45b)}#sbx .dot.err{background:var(--red)}
#sbx .pn{position:absolute;right:0;top:52px;z-index:40;width:min(340px,calc(100vw - 28px));background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px;box-shadow:0 14px 34px rgb(10 20 30/.2);display:none;overflow-wrap:anywhere}#sbx:not(#sbhost #sbx) .pn{top:auto;bottom:52px}
#sbx .pn.open{display:block}#sbx input{width:100%;margin:12px 0 8px}#sbx form button{width:100%}
#sbx .m{color:var(--mute);margin:4px 0 0}
@media(max-width:640px){#sbx .chip{padding:0 4px}#sbx .chip time,#sbx .chip .lg{display:none}}`;
    document.head.appendChild(s);
  }
  function close() { document.querySelector("#sbx .pn")?.classList.remove("open"); document.querySelector("#sbx .chip")?.setAttribute("aria-expanded", "false"); }
  function ui() {
    let el = document.getElementById("sbx");
    if (!el) { css(); el = document.createElement("div"); el.id = "sbx"; (document.getElementById("sbhost") || document.body).appendChild(el); el.addEventListener("click", onClick); el.addEventListener("submit", onSubmit);
      document.addEventListener("click", e => { if (!e.target.closest("#sbx")) close(); });
      document.addEventListener("keydown", e => { if (e.key === "Escape") close(); }); }
    const st = !sb ? "" : !email ? "off" : !scope ? "err" : canWrite ? (timer ? "wait" : "ok") : "ok";
    const label = !email ? "Đăng nhập" : !scope ? "Chưa được cấp quyền" : timer ? "Đang lưu…" : (canWrite ? "Đã đồng bộ" : "Chỉ xem");
    const open = el.querySelector(".pn")?.classList.contains("open");
    el.innerHTML = `<div class="pn${open ? " open" : ""}">${email
      ? `<b>${esc(email)}</b><p class="m">${esc(statusText || (canWrite ? "Dữ liệu được lưu lên máy chủ và đồng bộ giữa các máy." : "Tài khoản chỉ có quyền xem."))}</p><div style="margin-top:12px"><button data-a="out">Đăng xuất</button></div>`
      : `<b>Đăng nhập ${esc(opt.label || "")}</b><p class="m">Nhập email, hệ thống gửi link đăng nhập vào hộp thư.</p><form><input type="email" required placeholder="ten@email.com" autocomplete="email" aria-label="Email"><button class="primary">Gửi link đăng nhập</button></form><p class="m" data-r></p>`}</div>
      <button class="chip" data-a="tog" aria-expanded="${!!open}"><span class="dot ${st}"></span><span>${esc(label)}${email ? "" : '<span class="lg"> để đồng bộ</span>'}</span>${scope && !timer && lastAt ? `<time>${lastAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time>` : ""}</button>`;
  }
  function onClick(e) {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "tog") { const o = document.querySelector("#sbx .pn").classList.toggle("open"); document.querySelector("#sbx .chip").setAttribute("aria-expanded", o); }
    if (a === "out") sb.auth.signOut().then(() => location.reload());
  }
  async function onSubmit(e) {
    e.preventDefault();
    const em = e.target.querySelector("input").value.trim(), r = document.querySelector("#sbx [data-r]");
    const { error } = await sb.auth.signInWithOtp({ email: em, options: { emailRedirectTo: location.origin + location.pathname } });
    r.textContent = error ? error.message : "Đã gửi link tới " + em + ". Mở email và bấm link để vào.";
  }
  async function pull(first) {
    const { data, error } = await sb.from("app_state").select("data").eq("app", opt.app).eq("scope", scope).maybeSingle();
    if (error) { statusText = "Không đọc được dữ liệu: " + error.message; ui(); return; }
    if (data && data.data) { opt.onRemote(data.data, !!first); lastAt = new Date(); }
    else if (canWrite) await write();
    ready = true; ui();
  }
  async function write() {
    timer = null;
    if (!canWrite) return;
    const d = Object.assign({}, opt.getData(), { _cid: cid });
    const { error } = await sb.from("app_state").upsert({ app: opt.app, scope, data: d, updated_at: new Date().toISOString() });
    if (error) statusText = "Không lưu được: " + error.message; else { statusText = ""; lastAt = new Date(); }
    ui();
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
    if (!session) { ui(); return; }
    email = session.user.email || "";
    if (o.perUser) { scope = session.user.id; canWrite = true; }
    else {
      const { data: m } = await sb.from("app_members").select("role").eq("app", o.app).eq("email", email).maybeSingle();
      if (m) { scope = "main"; canWrite = m.role !== "viewer"; }
      else statusText = "Email này chưa được thêm vào danh sách thành viên. Nhờ quản trị thêm vào bảng app_members.";
    }
    ui();
    if (!scope) return;
    await pull(true);
    sb.channel("app_state_" + o.app).on("postgres_changes", { event: "*", schema: "public", table: "app_state", filter: "app=eq." + o.app }, p => {
      const r = p.new; if (!r || r.scope !== scope || !r.data || r.data._cid === cid) return;
      opt.onRemote(r.data, false); lastAt = new Date(); ui();
    }).subscribe();
    addEventListener("beforeunload", () => { if (timer) write(); });
  }
  window.SBSYNC = { init, push, get on() { return !!scope; } };
})();
