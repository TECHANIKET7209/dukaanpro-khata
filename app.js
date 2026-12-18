"use strict";

/* ---------- Helpers ---------- */
const $ = (s) => document.querySelector(s);
const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(n || 0));
const today = () => new Date().toISOString().slice(0, 10);
const uid = () =>
  crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

/* ---------- State ---------- */
const storeKey = "dukaanpro_demo_v1";
const defaultState = {
  owner: null,
  activeShop: null,
  shops: [],
  customers: [],
  entries: [],
};
let state;
try {
  state = JSON.parse(localStorage.getItem(storeKey)) || { ...defaultState };
} catch (err) {
  state = { ...defaultState };
}
let page = "dashboard";
let modalAction = null;

function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(state));
  } catch (err) {
    toast("Data save nahi ho paaya (browser storage full/blocked)");
  }
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}
const activeShop = () => state.shops.find((s) => s.id === state.activeShop);
const shopCustomers = () =>
  state.customers.filter((c) => c.shopId === state.activeShop);
const shopEntries = () =>
  state.entries.filter((e) => e.shopId === state.activeShop);
const balance = (customerId) =>
  shopEntries()
    .filter((e) => e.customerId === customerId)
    .reduce((a, e) => a + (e.type === "udhaar" ? e.amount : -e.amount), 0);
const fmtDate = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
const byNewest = (a, b) => (b.createdAt || "").localeCompare(a.createdAt || "");

/* ---------- App shell ---------- */
function showApp() {
  $("#loginView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#ownerName").value = state.owner || "";
  $("#year").textContent = new Date().getFullYear();
  $("#todayLabel").textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  renderShops();
  render();
}

$("#loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  state.owner = $("#ownerName").value.trim();
  save();
  if (!state.shops.length) {
    const s = { id: uid(), name: "Meri Kirana Store", phone: "", address: "" };
    state.shops.push(s);
    state.activeShop = s.id;
    save();
  }
  showApp();
});

$("#logoutBtn").onclick = () => {
  $("#appView").classList.add("hidden");
  $("#loginView").classList.remove("hidden");
};

function renderShops() {
  const sel = $("#shopSelect");
  sel.innerHTML = state.shops
    .map((s) => `<option value="${s.id}">${esc(s.name)}</option>`)
    .join("");
  sel.value = state.activeShop || "";
}

$("#shopSelect").onchange = (e) => {
  state.activeShop = e.target.value;
  save();
  render();
};

$("#addShopBtn").onclick = () =>
  openModal(
    "Add a shop",
    `<div class="form-grid">
      <label class="wide">Shop name<input name="name" required placeholder="e.g. Sharma General Store"></label>
      <label>Mobile number<input name="phone" inputmode="tel" placeholder="10 digit number"></label>
      <label>Address<input name="address" placeholder="Shop address"></label>
    </div>`,
    (data) => {
      const s = { id: uid(), ...data };
      state.shops.push(s);
      state.activeShop = s.id;
      save();
      renderShops();
      render();
      toast("Shop added");
    },
  );

$("#nav").onclick = (e) => {
  const b = e.target.closest("[data-page]");
  if (!b) return;
  page = b.dataset.page;
  document
    .querySelectorAll(".nav-item")
    .forEach((x) => x.classList.toggle("active", x === b));
  render();
};

$("#quickEntryBtn").onclick = () => newEntry();

/* ---------- Modal ---------- */
function openModal(title, html, callback) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  modalAction = callback;
  $("#modal").showModal();
}

$("#modalForm").addEventListener("submit", (e) => {
  if (e.submitter?.value === "cancel") return; // dialog closes by itself
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  const data = Object.fromEntries(fd.entries());
  if (modalAction) modalAction(data);
  $("#modal").close();
});

/* ---------- Router ---------- */
function render() {
  if (!activeShop() && state.shops.length) {
    state.activeShop = state.shops[0].id;
    save();
  }
  const titles = {
    dashboard: ["OVERVIEW", "Dashboard"],
    customers: ["RELATIONSHIPS", "Customers"],
    transactions: ["LEDGER", "Udhaar & Payments"],
    reports: ["BUSINESS SUMMARY", "Reports"],
    settings: ["PREFERENCES", "Settings"],
  };
  $("#pageEyebrow").textContent = titles[page][0];
  $("#pageTitle").textContent = titles[page][1];
  const root = $("#pageContent");
  if (!activeShop()) {
    root.innerHTML = '<div class="empty">Add a shop to get started.</div>';
    return;
  }
  const pages = {
    dashboard: dashboardPage,
    customers: customersPage,
    transactions: transactionsPage,
    reports: reportsPage,
    settings: settingsPage,
  };
  pages[page]();
}

/* ---------- Dashboard ---------- */
function dashboardPage() {
  const cs = shopCustomers();
  const es = shopEntries();
  const debit = es
    .filter((e) => e.type === "udhaar")
    .reduce((a, e) => a + e.amount, 0);
  const paid = es
    .filter((e) => e.type === "payment")
    .reduce((a, e) => a + e.amount, 0);
  const out = debit - paid;
  const month = es.filter((e) => e.date?.slice(0, 7) === today().slice(0, 7));
  const collected = month
    .filter((e) => e.type === "payment")
    .reduce((a, e) => a + e.amount, 0);

  $("#pageContent").innerHTML = `
    <div class="notice"><b>Demo mode:</b> Abhi data isi browser/device mein save hota hai. WhatsApp automatic delivery aur secure multi-device sync live backend connect karne ke baad activate honge.</div>
    <div class="stats">
      <div class="stat"><div class="stat-top">Total customers <span class="stat-icon">♙</span></div><strong>${cs.length}</strong><small>In this shop</small></div>
      <div class="stat"><div class="stat-top">Total udhaar <span class="stat-icon">↗</span></div><strong>${money(debit)}</strong><small>All-time credit entries</small></div>
      <div class="stat"><div class="stat-top">Collected this month <span class="stat-icon">₹</span></div><strong>${money(collected)}</strong><small>Payments received</small></div>
      <div class="stat"><div class="stat-top">Outstanding <span class="stat-icon">◷</span></div><strong>${money(out)}</strong><small>Net customer balance</small></div>
    </div>
    <div class="section-head"><h3>Recent activity</h3><button class="outline" onclick="newEntry()">＋ New entry</button></div>
    ${entriesTable(es.slice().sort(byNewest).slice(0, 8))}`;
}

/* ---------- Customers ---------- */
function customersPage() {
  const cs = shopCustomers();
  $("#pageContent").innerHTML = `
    <div class="toolbar">
      <input id="customerSearch" placeholder="Search customer name or phone...">
      <button class="primary" onclick="addCustomer()">＋ Add customer</button>
    </div>
    <div id="customerTable">${customerTable(cs)}</div>`;
  $("#customerSearch").oninput = (e) => {
    const q = e.target.value.toLowerCase();
    $("#customerTable").innerHTML = customerTable(
      cs.filter((c) => (c.name + c.phone).toLowerCase().includes(q)),
    );
  };
}

function customerTable(cs) {
  if (!cs.length)
    return '<div class="panel empty">No customers yet. Add your first customer.</div>';
  return `<div class="table-wrap"><table>
    <thead><tr><th>Customer</th><th>Phone</th><th>Outstanding</th><th>WhatsApp consent</th><th>Action</th></tr></thead>
    <tbody>${cs
      .map(
        (c) => `<tr>
          <td class="customer-title">${esc(c.name)}</td>
          <td>${esc(c.phone || "—")}</td>
          <td class="amount">${money(balance(c.id))}</td>
          <td><span class="badge ${c.consent ? "paid" : ""}">${c.consent ? "Opted in" : "Not recorded"}</span></td>
          <td><button class="action-link" onclick="viewCustomer('${c.id}')">View ledger →</button></td>
        </tr>`,
      )
      .join("")}</tbody></table></div>`;
}

function addCustomer() {
  openModal(
    "Add customer",
    `<div class="form-grid">
      <label>Name<input name="name" required placeholder="Customer full name"></label>
      <label>Mobile / WhatsApp<input name="phone" required inputmode="tel" placeholder="91XXXXXXXXXX"></label>
      <label class="wide"><span><input style="width:auto;margin-right:8px" type="checkbox" name="consent" value="yes">Customer has agreed to receive WhatsApp transaction updates</span></label>
    </div>`,
    (d) => {
      state.customers.push({
        id: uid(),
        shopId: state.activeShop,
        name: d.name.trim(),
        phone: d.phone.replace(/\D/g, ""),
        consent: d.consent === "yes",
        createdAt: new Date().toISOString(),
      });
      save();
      render();
      toast("Customer added");
    },
  );
}

/* ---------- Entries ---------- */
function newEntry(customerId = "") {
  if (!shopCustomers().length) {
    toast("Please add a customer first");
    addCustomer();
    return;
  }
  const options = shopCustomers()
    .map(
      (c) =>
        `<option value="${c.id}" ${c.id === customerId ? "selected" : ""}>${esc(c.name)} · ${esc(c.phone)}</option>`,
    )
    .join("");
  openModal(
    "New udhaar / payment",
    `<div class="form-grid">
      <label class="wide">Customer<select name="customerId" required>${options}</select></label>
      <label>Entry type<select name="type"><option value="udhaar">Udhaar / Credit given</option><option value="payment">Payment received</option></select></label>
      <label>Amount (₹)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="500"></label>
      <label>Date<input name="date" type="date" value="${today()}" required></label>
      <label>Description<input name="description" placeholder="Kirana items / Cash / UPI"></label>
      <label class="wide"><span><input style="width:auto;margin-right:8px" type="checkbox" name="send" value="yes" checked>Queue WhatsApp notification (requires live API setup)</span></label>
    </div>`,
    (d) => {
      const c = shopCustomers().find((x) => x.id === d.customerId);
      const e = {
        id: uid(),
        shopId: state.activeShop,
        customerId: d.customerId,
        type: d.type,
        amount: Number(d.amount),
        date: d.date,
        description: d.description || "",
        createdAt: new Date().toISOString(),
        notify: d.send === "yes",
      };
      state.entries.push(e);
      save();
      render();
      toast("Transaction saved");
      if (d.send === "yes") sendWhatsApp(c, e);
    },
  );
}

function sendWhatsApp(c, e) {
  if (!c?.phone) {
    toast("Customer phone missing; notification not sent");
    return;
  }
  const bal = balance(c.id);
  const msg =
    e.type === "udhaar"
      ? `Namaste ${c.name}, ${activeShop().name} se aapka udhaar ₹${e.amount.toFixed(2)} record hua hai. Total baaki: ₹${bal.toFixed(2)}. Dhanyavaad.`
      : `Namaste ${c.name}, aapka ₹${e.amount.toFixed(2)} payment receive hua. Remaining balance: ₹${bal.toFixed(2)}. Dhanyavaad.`;
  const url = `https://wa.me/${c.phone}?text=${encodeURIComponent(msg)}`;
  toast("Demo: WhatsApp share khol rahe hain");
  window.open(url, "_blank", "noopener");
}

function transactionsPage() {
  const es = shopEntries().slice().sort(byNewest);
  $("#pageContent").innerHTML = `
    <div class="toolbar">
      <input id="entrySearch" placeholder="Search customer / description...">
      <button class="primary" onclick="newEntry()">＋ New entry</button>
    </div>
    <div id="entryTable">${entriesTable(es)}</div>`;
  $("#entrySearch").oninput = (e) => {
    const q = e.target.value.toLowerCase();
    $("#entryTable").innerHTML = entriesTable(
      es.filter((x) => {
        const c = shopCustomers().find((c) => c.id === x.customerId);
        return ((c?.name || "") + x.description).toLowerCase().includes(q);
      }),
    );
  };
}

function entriesTable(es) {
  if (!es.length)
    return '<div class="panel empty">No transactions yet. Create your first udhaar or payment entry.</div>';
  return `<div class="table-wrap"><table>
    <thead><tr><th>Date</th><th>Customer</th><th>Type</th><th>Description</th><th>Amount</th><th>Balance</th><th>Receipt</th></tr></thead>
    <tbody>${es
      .map((e) => {
        const c = shopCustomers().find((c) => c.id === e.customerId);
        return `<tr>
          <td>${fmtDate(e.date)}</td>
          <td>${esc(c?.name || "Unknown")}</td>
          <td><span class="badge ${e.type === "payment" ? "paid" : ""}">${e.type === "payment" ? "Payment" : "Udhaar"}</span></td>
          <td>${esc(e.description || "—")}</td>
          <td class="amount">${money(e.amount)}</td>
          <td class="amount">${money(balanceAt(e.customerId, e.id))}</td>
          <td><button class="action-link" onclick="receipt('${e.id}')">Print / PDF</button></td>
        </tr>`;
      })
      .join("")}</tbody></table></div>`;
}

function balanceAt(cid, eid) {
  let sum = 0;
  const list = shopEntries()
    .filter((x) => x.customerId === cid)
    .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
  for (const e of list) {
    sum += e.type === "udhaar" ? e.amount : -e.amount;
    if (e.id === eid) return sum;
  }
  return sum;
}

function viewCustomer(id) {
  const c = shopCustomers().find((x) => x.id === id);
  if (!c) return;
  const es = shopEntries()
    .filter((e) => e.customerId === id)
    .sort(byNewest);
  $("#pageTitle").textContent = c.name;
  $("#pageEyebrow").textContent = "CUSTOMER LEDGER";
  $("#pageContent").innerHTML = `
    <div class="section-head">
      <div>
        <div class="muted">${esc(c.phone)}</div>
        <div class="detail-balance">${money(balance(id))}</div>
        <small class="muted">Current outstanding balance</small>
      </div>
      <div>
        <button class="outline" onclick="render()">← Back</button>
        <button class="primary" onclick="newEntry('${id}')">＋ Add entry</button>
      </div>
    </div>
    <div class="toolbar">
      <button class="outline" onclick="customerStatement('${id}')">Download statement CSV</button>
      <button class="outline" onclick="shareBalance('${id}')">WhatsApp balance</button>
    </div>
    ${entriesTable(es)}`;
}

function receipt(id) {
  const e = shopEntries().find((x) => x.id === id);
  const c = shopCustomers().find((x) => x.id === e?.customerId);
  if (!e || !c) return;
  const w = window.open("", "_blank");
  if (!w) {
    toast("Popup blocked. Browser mein popups allow karein.");
    return;
  }
  w.document.write(
    `<html><head><title>DukaanPro Receipt</title><style>body{font:15px Arial;padding:35px;color:#172b28}h1{color:#0d7665}hr{border:0;border-top:1px solid #ddd;margin:20px 0}.total{font-size:25px;font-weight:bold}small{color:#777}</style></head><body><h1>${esc(activeShop().name)}</h1><small>Transaction receipt · ${fmtDate(e.date)}</small><hr><p>Customer: <b>${esc(c.name)}</b></p><p>Phone: ${esc(c.phone)}</p><p>Type: ${e.type === "udhaar" ? "Udhaar" : "Payment received"}</p><p>Description: ${esc(e.description || "—")}</p><p class="total">${money(e.amount)}</p><hr><p>Current outstanding balance: <b>${money(balance(c.id))}</b></p><small>Generated by DukaanPro Khata</small><script>window.print()<\/script></body></html>`,
  );
  w.document.close();
}

function shareBalance(id) {
  const c = shopCustomers().find((x) => x.id === id);
  if (!c) return;
  const msg = `Namaste ${c.name}, ${activeShop().name} mein aapka current outstanding balance ${money(balance(id))} hai. Kripya apna hisaab check kar lein.`;
  window.open(
    `https://wa.me/${c.phone}?text=${encodeURIComponent(msg)}`,
    "_blank",
    "noopener",
  );
}

/* ---------- Export / reports ---------- */
function customerStatement(id) {
  const c = shopCustomers().find((x) => x.id === id);
  const es = shopEntries().filter((e) => e.customerId === id);
  downloadCSV(`${c.name}-statement.csv`, [
    ["Date", "Type", "Amount", "Description", "Balance"],
    ...es.map((e) => [
      e.date,
      e.type,
      e.amount,
      e.description,
      balanceAt(id, e.id),
    ]),
  ]);
}

function downloadCSV(name, rows) {
  const csv = rows
    .map((r) =>
      r.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","),
    )
    .join("\n");
  const a = document.createElement("a");
  // BOM added so Excel reads UTF-8 (₹, Hindi names) correctly
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function reportsPage() {
  const es = shopEntries();
  const debit = es
    .filter((e) => e.type === "udhaar")
    .reduce((a, e) => a + e.amount, 0);
  const paid = es
    .filter((e) => e.type === "payment")
    .reduce((a, e) => a + e.amount, 0);
  $("#pageContent").innerHTML = `
    <div class="report-cards">
      <div class="stat"><div class="stat-top">Total credit given</div><strong>${money(debit)}</strong></div>
      <div class="stat"><div class="stat-top">Total payment received</div><strong>${money(paid)}</strong></div>
      <div class="stat"><div class="stat-top">Outstanding balance</div><strong>${money(debit - paid)}</strong></div>
      <div class="stat"><div class="stat-top">Active customers</div><strong>${shopCustomers().length}</strong></div>
    </div>
    <div class="section-head"><h3>Export records</h3></div>
    <div class="panel">
      <p class="muted">Current shop ke customer aur ledger records CSV mein download karein.</p>
      <button class="primary" onclick="exportShop()">Download shop report CSV</button>
    </div>`;
}

function exportShop() {
  const rows = [
    ["Customer", "Phone", "Total Udhaar", "Total Payment", "Balance"],
  ];
  shopCustomers().forEach((c) => {
    const es = shopEntries().filter((e) => e.customerId === c.id);
    rows.push([
      c.name,
      c.phone,
      es.filter((e) => e.type === "udhaar").reduce((a, e) => a + e.amount, 0),
      es.filter((e) => e.type === "payment").reduce((a, e) => a + e.amount, 0),
      balance(c.id),
    ]);
  });
  downloadCSV("dukaanpro-shop-report.csv", rows);
}

/* ---------- Settings ---------- */
function settingsPage() {
  $("#pageContent").innerHTML = `
    <div class="panel">
      <h3>Shop settings</h3>
      <p class="muted">Active shop: ${esc(activeShop().name)}</p>
      <p class="muted">Phone: ${esc(activeShop().phone || "Not added")} · Address: ${esc(activeShop().address || "Not added")}</p>
      <button class="outline" onclick="editShop()">Edit shop details</button>
    </div>
    <div class="section-head"><h3>Production setup required</h3></div>
    <div class="notice">Automatic WhatsApp API, secure owner authentication, cloud sync, multi-device access and server-side backups are not active in this browser demo. Connect Supabase and Meta WhatsApp Cloud API before storing real customer records.</div>
    <div class="panel">
      <h3>Data backup</h3>
      <p class="muted">Demo data is stored in this browser only. Export a copy before clearing browser data.</p>
      <button class="outline" onclick="backupData()">Export local backup JSON</button>
    </div>`;
}

function editShop() {
  const s = activeShop();
  openModal(
    "Edit shop",
    `<div class="form-grid">
      <label class="wide">Shop name<input name="name" required value="${esc(s.name)}"></label>
      <label>Phone<input name="phone" value="${esc(s.phone || "")}"></label>
      <label>Address<input name="address" value="${esc(s.address || "")}"></label>
    </div>`,
    (d) => {
      Object.assign(s, d);
      save();
      renderShops();
      render();
      toast("Shop updated");
    },
  );
}

function backupData() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
  );
  a.download = "dukaanpro-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Start ---------- */
if (state.owner) showApp();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .then(() => console.log("DukaanPro PWA Ready"))
      .catch((error) => console.log("Service Worker Error:", error));
  });
}