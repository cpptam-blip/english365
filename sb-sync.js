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
    s.textContent = `#sbx{position:fixed;right:12px;bottom:12px;z-index:9999;font:14px/1.4 system-ui,sans-serif;color:#15171c}
#sbx .chip{background:#fff;border:1px solid #d8dbe0;border-radius:22px;padding:8px 14px;box-shadow:0 4px 16px rgba(0,0,0,.15);cursor:pointer;display:flex;gap:8px;align-items:center;min-height:40px}
#sbx .dot{width:9px;height:9px;border-radius:50%;background:#9aa0ab}#sbx .dot.ok{background:#1f9d55}#sbx .dot.wait{background:#e0a100}#sbx .dot.err{background:#d7263d}
#sbx .pn{position:absolute;right:0;bottom:52px;width:min(340px,calc(100vw - 24px));background:#fff;border:1px solid #d8dbe0;border-radius:12px;padding:16px;box-shadow:0 8px 30px rgba(0,0,0,.2);display:none}
#sbx .pn.open{display:block}#sbx input{width:100%;font-size:16px;padding:9px 10px;border:1px solid #c9cdd3;border-radius:8px;margin:8px 0;box-sizing:border-box}
#sbx button{font:inherit;min-height:40px;padding:8px 14px;border-radius:8px;border:1px solid #c9cdd3;background:#fff;cursor:pointer}#sbx button.p{background:#15171c;color:#fff;border-color:#15171c}
#sbx .m{color:#5a606b;font-size:13px;margin:6px 0 0}`;
    document.head.appendChild(s);
  }
  function ui() {
    let el = document.getElementById("sbx");
    if (!el) { css(); el = document.createElement("div"); el.id = "sbx"; document.body.appendChild(el); el.addEventListener("click", onClick); el.addEventListener("submit", onSubmit); }
    const st = !sb ? "" : !email ? "off" : !scope ? "err" : canWrite ? (timer ? "wait" : "ok") : "ok";
    const label = !email ? "Đăng nhập để đồng bộ" : !scope ? "Chưa được cấp quyền" : timer ? "Đang lưu…" : (canWrite ? "Đã đồng bộ" : "Chỉ xem") + (lastAt ? " · " + lastAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "");
    const open = el.querySelector(".pn")?.classList.contains("open");
    el.innerHTML = `<div class="pn${open ? " open" : ""}">${email
      ? `<b>${esc(email)}</b><p class="m">${esc(statusText || (canWrite ? "Dữ liệu được lưu lên máy chủ và đồng bộ giữa các máy." : "Tài khoản chỉ có quyền xem."))}</p><div style="margin-top:12px"><button data-a="out">Đăng xuất</button></div>`
      : `<b>Đăng nhập ${esc(opt.label || "")}</b><p class="m">Nhập email, hệ thống gửi link đăng nhập vào hộp thư.</p><form><input type="email" required placeholder="ten@email.com" autocomplete="email" aria-label="Email"><button class="p">Gửi link đăng nhập</button></form><p class="m" data-r></p>`}</div>
      <div class="chip" data-a="tog" role="button" tabindex="0"><span class="dot ${st}"></span>${esc(label)}</div>`;
  }
  function onClick(e) {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "tog") document.querySelector("#sbx .pn").classList.toggle("open");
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
