/* Đăng nhập (mật khẩu hoặc link email), đặt mật khẩu, quản lý người dùng và vai trò.
   Chép từ PMO và Roster (gốc ở pmo-2027-minisite), chỉ khác: tài khoản do quản trị tạo sẵn trên Supabase (link email không tự tạo tài khoản mới), vào bằng mật khẩu thì không hỏi đặt mật khẩu. */
(function () {
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const badLink = /error_code=otp_expired|error=access_denied/.test(location.hash);
  function vi(e) {
    const m = String((e && e.message) || e || "");
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Mất kết nối mạng, chưa lưu được.";
    if (/email rate limit/i.test(m)) return "Đã hết lượt gửi email trong giờ này. Hãy đăng nhập bằng mật khẩu hoặc thử lại sau 1 giờ.";
    if (/rate limit|only request this after/i.test(m)) return "Thao tác quá nhanh. Vui lòng thử lại sau 1 phút.";
    if (/invalid login credentials/i.test(m)) return "Email hoặc mật khẩu chưa đúng. Nếu quên mật khẩu, hãy dùng link qua email.";
    if (/signups? not allowed/i.test(m)) return "Email này chưa có tài khoản. Liên hệ quản trị để được cấp.";
    if (/email not confirmed/i.test(m)) return "Tài khoản chưa được xác nhận. Nhờ quản trị tạo lại và chọn Auto Confirm User.";
    if (/different from the old/i.test(m)) return "Mật khẩu mới phải khác mật khẩu cũ.";
    if (/password/i.test(m) && /weak|at least|contain|pwned/i.test(m)) return "Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký hiệu.";
    if (/reauthenticat/i.test(m)) return "Phiên đăng nhập đã cũ. Hãy đăng nhập lại rồi đặt mật khẩu.";
    if (/row-level security|permission denied/i.test(m)) return "Bạn không có quyền thực hiện thao tác này.";
    if (/foreign key/i.test(m)) return "Mục này đang được sử dụng nên không xoá được.";
    if (/duplicate key/i.test(m)) return "Mục này đã tồn tại.";
    return m || "Có lỗi xảy ra";
  }
  const ok = r => { if (r.error) throw new Error(vi(r.error)); return r.data; };
  let styled = false;
  function css() {
    if (styled) return; styled = true;
    const s = document.createElement("style");
    s.textContent = `.ax-in{width:min(400px,100%);margin:0 auto;background:var(--card,#fff);color:var(--ink,#15171c);border:1px solid var(--line,#ddd);border-radius:16px;padding:28px;display:grid;gap:14px;text-align:left}
.ax-in h1{margin:0;font-size:22px;line-height:1.2}.ax-in p{margin:0}
.ax-f{display:grid;gap:5px;font-size:13px;font-weight:500}.ax-f input,.ax-f select{width:100%}
.ax-b{font:inherit;font-weight:600;min-height:42px;padding:8px 14px;border-radius:8px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:inherit;cursor:pointer}.ax-b:disabled{opacity:.5}
.ax-b.p{background:var(--ax,#123f35);color:var(--axi,#fff);border-color:transparent}.ax-b.s{min-height:34px;padding:4px 10px;font-size:13px}.ax-b.d{background:#c62f2f;color:#fff;border-color:transparent}
.ax-e{color:var(--bad,var(--qh,#c62f2f));font-size:14px}.ax-m{color:var(--mut,var(--mute,#666));font-size:14px}
.ax-gate{position:fixed;inset:0;z-index:9000;background:var(--bg,#f4f4f4);display:grid;place-items:center;padding:16px;overflow:auto}
dialog.ax-d{border:0;border-radius:14px;padding:0;background:var(--card,#fff);color:var(--ink,#15171c);width:min(460px,94vw);max-height:90vh;overflow:auto}dialog.ax-d::backdrop{background:#0008}
dialog.ax-d form{display:grid;gap:14px;padding:20px}dialog.ax-d h2{margin:0;font-size:18px}dialog.ax-d p{margin:0}dialog.ax-d footer{display:flex;gap:8px;justify-content:flex-end}
.ax-c{background:var(--card,#fff);border:1px solid var(--line,#ddd);border-radius:12px;padding:16px;margin-bottom:16px}.ax-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.ax-h h2{flex:1;margin:0;font-size:17px}
.ax-s{overflow-x:auto}.ax-s input[type=checkbox],.ax-k input{width:19px;height:19px;min-height:0;padding:0}.ax-s textarea{width:118px;min-height:58px;font-size:13px;font-weight:600;text-align:center;resize:none;padding:6px}
.ax-s .c{text-align:center}.ax-s th.c{padding:4px}.ax-s .g td{font-weight:700;padding-top:18px}.ax-s td:first-child{min-width:150px}.ax-t{display:inline-block;font-size:12px;font-weight:600;padding:2px 8px;border-radius:20px;background:color-mix(in srgb,#1f9d55 16%,transparent)}.ax-t.o{background:color-mix(in srgb,#888 22%,transparent)}
.ax-k{display:flex;gap:8px;align-items:center;font-size:14px}`;
    document.head.appendChild(s);
  }
  const busy = async (b, f, err) => { if (b.disabled) return; b.disabled = true; try { await f(); } catch (e) { console.error(e); err(e.message || "Có lỗi xảy ra"); } finally { b.disabled = false; } };
  function dialog(title, body, { okText = "Lưu", cancel = "Huỷ", danger } = {}) {
    css();
    return new Promise(res => {
      const d = document.createElement("dialog"); d.className = "ax-d";
      d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${body}<footer><button type="button" class="ax-b" data-x>${esc(cancel)}</button><button class="ax-b ${danger ? "d" : "p"}" value="ok">${esc(okText)}</button></footer></form>`;
      document.body.append(d); const f = d.querySelector("form"); d.querySelector("[data-x]").onclick = () => d.close();
      d.onclose = () => { const r = d.returnValue === "ok" ? Object.fromEntries(new FormData(f)) : null; if (r) f.querySelectorAll("input[type=checkbox]").forEach(c => r[c.name] = c.checked); d.remove(); res(r); };
      d.showModal();
    });
  }
  /* Màn hình đăng nhập. Đăng nhập xong thì tải lại trang. */
  function login(el, sb, title, msg = badLink ? "Link đăng nhập đã hết hạn hoặc đã được dùng." : "") {
    css();
    el.innerHTML = `<form class="ax-in"><h1>${esc(title)}</h1>${msg ? `<p class="ax-m">${esc(msg)}</p>` : ""}<label class="ax-f">Email<input type="email" name="email" required autocomplete="username"></label><label class="ax-f">Mật khẩu<input type="password" name="pw" required autocomplete="current-password"></label><p class="ax-e" role="alert" hidden></p><button class="ax-b p">Đăng nhập</button><button type="button" class="ax-b" data-link>Gửi link qua email</button></form>`;
    const f = el.querySelector("form"), em = () => f.email.value.trim().toLowerCase(), er = f.querySelector(".ax-e"), err = m => { er.textContent = m; er.hidden = false; }, back = location.origin + location.pathname;
    f.onsubmit = e => { e.preventDefault(); er.hidden = true; busy(f.querySelector(".p"), async () => { ok(await sb.auth.signInWithPassword({ email: em(), password: f.pw.value })); if (/error/.test(location.hash)) history.replaceState(null, "", location.pathname); location.reload(); }, err); };
    f.querySelector("[data-link]").onclick = e => { if (!f.email.reportValidity()) return; er.hidden = true; const m = em(); busy(e.currentTarget, async () => { ok(await sb.auth.signInWithOtp({ email: m, options: { emailRedirectTo: back, shouldCreateUser: false } })); f.innerHTML = `<h1>Kiểm tra email</h1><p>Link đăng nhập đã được gửi tới <b>${esc(m)}</b>. Hãy mở email mới nhất.</p><button type="button" class="ax-b">Quay lại</button>`; f.querySelector("button").onclick = () => login(el, sb, title, ""); }, err); };
  }
  function gate(html) { css(); let g = document.querySelector(".ax-gate"); if (!g) { g = document.createElement("div"); g.className = "ax-gate"; document.body.append(g); } g.innerHTML = html || ""; return g; }
  async function password(sb, email, first, toast) {
    for (let e = ""; ;) {
      const r = await dialog(first ? "Đặt mật khẩu" : "Đổi mật khẩu", `${e ? `<p class="ax-e" role="alert">${esc(e)}</p>` : ""}${first ? '<p class="ax-m">Lần sau đăng nhập bằng mật khẩu, không cần chờ email. Mật khẩu này dùng chung cho các app của công ty mà bạn được cấp quyền.</p>' : ""}<input type="email" autocomplete="username" value="${esc(email)}" hidden><label class="ax-f">Mật khẩu mới (từ 8 ký tự)<input type="password" name="a" minlength="8" maxlength="72" required autocomplete="new-password"></label><label class="ax-f">Nhập lại mật khẩu<input type="password" name="b" required autocomplete="new-password"></label>`, { cancel: first ? "Để sau" : "Huỷ" });
      if (!r) return; if (r.a !== r.b) { e = "Hai mật khẩu chưa giống nhau."; continue; }
      try { ok(await sb.auth.updateUser({ password: r.a, data: { has_pw: true } })); toast("Đã lưu mật khẩu"); return; } catch (x) { e = x.message; }
    }
  }
  const byPw = s => { try { return JSON.parse(atob(s.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).amr.some(a => a.method === "password"); } catch (e) { return false; } };
  const askFirst = (sb, session, toast) => { if (!byPw(session) && !session.user.user_metadata?.has_pw) password(sb, session.user.email, true, toast); };

  /* Tab "Người dùng" và "Vai trò".
     o = { sb, app, table, me (email), role (id), perms {mã: tên}, outlets? [tên], fields? [{k, label, list?, options?}], toast, changed } */

  async function load(o) {
    let q = o.sb.from(o.table).select("*"); if (o.table === "app_members") q = q.eq("app", o.app); q = q.order("email");
    const [m, r] = await Promise.all([q, o.sb.from("app_roles").select("*").eq("app", o.app).order("sort")]); return { M: ok(m), R: ok(r) };
  }
  async function settings(el, tab, o) {
    css(); if (!el.childElementCount) el.innerHTML = '<p class="ax-m">Đang tải…</p>';
    let D; try { D = await load(o); } catch (e) { el.innerHTML = `<p class="ax-e">${esc(e.message)}</p>`; return; }
    if (el.isConnected) (tab === "roles" ? roles : users)(el, D, o);
  }
  const again = (el, tab, o) => { o.changed && o.changed(); return settings(el, tab, o); };
  function users(el, { M, R }, o) {
    const F = o.fields || [], rn = id => R.find(r => r.id === id)?.name || id;
    el.innerHTML = `<div class="ax-c"><div class="ax-h"><h2>Người dùng</h2><button class="ax-b p s" data-e="new">Thêm người dùng</button></div><div class="ax-s"><table><thead><tr><th>Email</th><th>Tên</th><th>Vai trò</th>${F.map(f => `<th>${esc(f.label)}</th>`).join("")}<th>Trạng thái</th><th></th></tr></thead><tbody>${M.map((m, i) => `<tr><td>${esc(m.email)}</td><td>${esc(m.name || "–")}</td><td>${esc(rn(m.role))}</td>${F.map(f => `<td>${esc(m[f.k] || f.empty || "–")}</td>`).join("")}<td><span class="ax-t${m.active ? "" : " o"}">${m.active ? "Đang dùng" : "Đã khoá"}</span></td><td style="white-space:nowrap"><button class="ax-b s" data-e="${i}">Sửa</button> <button class="ax-b s" data-d="${i}">Xoá</button></td></tr>`).join("")}</tbody></table></div></div>`;
    const key = email => o.table === "app_members" ? { app: o.app, email } : { email };
    const del = async email => { if (!ok(await o.sb.from(o.table).delete().match(key(email)).select("email")).length) throw new Error("Bạn không có quyền thực hiện thao tác này."); };
    el.querySelectorAll("[data-e]").forEach(b => b.onclick = async () => {
      const m = M[b.dataset.e] || { email: "", name: "", role: "", active: true }, isNew = !m.email;
      const a = await dialog(isNew ? "Thêm người dùng" : "Sửa người dùng", `<label class="ax-f">Email<input name="email" type="email" required value="${esc(m.email)}"></label><label class="ax-f">Tên<input name="name" maxlength="80" value="${esc(m.name)}"></label><label class="ax-f">Vai trò<select name="role" required>${isNew ? '<option value="">Chọn vai trò</option>' : ""}${R.map(r => `<option value="${esc(r.id)}"${r.id === m.role ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>${F.map(f => `<label class="ax-f">${esc(f.label)}<select name="${f.k}"><option value="">${esc(f.empty || "–")}</option>${[...new Set([...f.options(), ...(m[f.k] ? [m[f.k]] : [])])].map(x => `<option${x === m[f.k] ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`).join("")}<label class="ax-k"><input type="checkbox" name="active"${m.active ? " checked" : ""}> Đang dùng</label>`);
      if (!a) return;
      busy(b, async () => {
        const email = a.email.trim().toLowerCase();
        if (email !== m.email && M.some(x => x.email === email)) throw new Error("Email này đã có");
        if (!isNew && email !== m.email && m.email === o.me) throw new Error("Không đổi được email đang đăng nhập. Hãy thêm email mới trước.");
        const row = { ...key(email), name: a.name.trim(), role: a.role, active: a.active }; F.forEach(f => row[f.k] = a[f.k] || null);
        ok(await o.sb.from(o.table).upsert(row).select("email")); if (!isNew && email !== m.email) await del(m.email);
        o.toast("Đã lưu"); await again(el, "users", o);
      }, o.toast);
    });
    el.querySelectorAll("[data-d]").forEach(b => b.onclick = async () => { const m = M[b.dataset.d]; if (await dialog("Xoá người dùng", `<p>${esc(m.email)} sẽ không còn vào được ứng dụng.</p>`, { okText: "Xoá", danger: 1 })) busy(b, async () => { await del(m.email); o.toast("Đã xoá"); await again(el, "users", o); }, o.toast); });
  }
  function roles(el, { M, R }, o) {
    const P = Object.entries(o.perms), OS = o.outlets || [], all = r => r.write_outlets.includes("*"), $ = s => el.querySelector(s);
    el.innerHTML = `<div class="ax-c"><div class="ax-h"><h2>Vai trò và quyền</h2><button class="ax-b s" data-add>Thêm vai trò</button><button class="ax-b p s" data-ok>Lưu quyền</button></div><div class="ax-s"><table><thead><tr><th>Quyền</th>${R.map((r, i) => `<th class="c"><textarea data-n="${i}" maxlength="60" aria-label="Tên vai trò">${esc(r.name)}</textarea></th>`).join("")}</tr></thead><tbody>${P.map(([k, l]) => `<tr><td>${esc(l)}</td>${R.map((r, i) => `<td class="c"><input type="checkbox" data-r="${i}" data-p="${k}"${r.perms.includes(k) ? " checked" : ""} aria-label="${esc(l + " – " + r.name)}"></td>`).join("")}</tr>`).join("")}${OS.length ? `<tr class="g"><td colspan="${R.length + 1}">Outlet được tạo và sửa việc</td></tr>${OS.map((x, j) => `<tr><td>${esc(x)}</td>${R.map((r, i) => `<td class="c"><input type="checkbox" data-r="${i}" data-w="${j}"${all(r) || r.write_outlets.includes(x) ? " checked" : ""} aria-label="${esc("Sửa " + x + " – " + r.name)}"></td>`).join("")}</tr>`).join("")}` : ""}<tr><td></td>${R.map((r, i) => `<td class="c"><button class="ax-b s" data-x="${i}">Xoá</button></td>`).join("")}</tr></tbody></table></div></div>`;
    $("[data-ok]").onclick = e => busy(e.currentTarget, async () => {
      const on = (i, k, v) => $(`[data-r="${i}"][data-${k}="${v}"]`).checked;
      const rows = R.map((r, i) => { const w = OS.filter((_, j) => on(i, "w", j)); return { app: o.app, id: r.id, sort: r.sort, name: $(`[data-n="${i}"]`).value.replace(/\s+/g, " ").trim() || r.name, perms: P.map(x => x[0]).filter(p => on(i, "p", p)), write_outlets: !OS.length || w.length === OS.length ? ["*"] : w }; });
      if (!rows.find(r => r.id === o.role)?.perms.includes("users") && !await dialog("Bỏ quyền của chính mình", "<p>Vai trò của bạn sẽ không còn quản lý được người dùng và vai trò.</p>", { okText: "Vẫn lưu", danger: 1 })) return;
      ok(await o.sb.from("app_roles").upsert(rows).select("id")); o.toast("Đã lưu quyền"); await again(el, "roles", o);
    }, o.toast);
    $("[data-add]").onclick = async e => {
      const b = e.currentTarget, a = await dialog("Thêm vai trò", `<label class="ax-f">Tên vai trò<input name="name" required maxlength="60"></label><label class="ax-f">Sao chép quyền từ<select name="from"><option value="">Chưa có quyền</option>${R.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}</select></label>`);
      if (a) busy(b, async () => { const s = R.find(r => r.id === a.from); ok(await o.sb.from("app_roles").insert({ app: o.app, id: "r" + Date.now().toString(36), name: a.name.trim(), perms: s ? s.perms : [], write_outlets: s ? s.write_outlets : ["*"], sort: Math.max(0, ...R.map(r => r.sort)) + 1 }).select("id")); o.toast("Đã thêm vai trò"); await settings(el, "roles", o); }, o.toast);
    };
    el.querySelectorAll("[data-x]").forEach(b => b.onclick = async () => { const r = R[b.dataset.x], n = M.filter(m => m.role === r.id).length; if (n) return o.toast(`Còn ${n} người dùng thuộc vai trò này`); if (await dialog("Xoá vai trò", `<p>${esc(r.name)}</p>`, { okText: "Xoá", danger: 1 })) busy(b, async () => { ok(await o.sb.from("app_roles").delete().match({ app: o.app, id: r.id }).select("id")); o.toast("Đã xoá"); await settings(el, "roles", o); }, o.toast); });
  }
  /* Tài khoản đang đăng nhập: null = chưa được cấp quyền, ném lỗi khi mất mạng */
  async function me(sb, app, table, email) {
    let q = sb.from(table).select("*").eq("email", email.toLowerCase()); if (table === "app_members") q = q.eq("app", app);
    const m = ok(await q.maybeSingle()); if (!m || !m.active) return null;
    const r = ok(await sb.from("app_roles").select("*").eq("app", app).eq("id", m.role).maybeSingle()); if (!r) return null;
    return { ...m, email: email.toLowerCase(), roleName: r.name, perms: r.perms, outs: r.write_outlets };
  }
  window.ACCESS = { login, gate, password, askFirst, settings, me, esc };
})();
