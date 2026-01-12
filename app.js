/** Gran Rifa — Single page (sin WhatsApp API)
 * - Apartado visual: 15 minutos (localStorage)
 * - Boletos: 0001–1000
 * - Máximo por registro: 20
 * - Botón WHATSAPP abre wa.me con mensaje prellenado
 */

const PRICE = 50;
const MAX_PER_ORDER = 20;
const HOLD_MS = 15 * 60 * 1000;
const PHONE_DEST = "524776792321"; // +52 477 679 2321

const el = (id) => document.getElementById(id);

const state = {
  page: 0, // 0..9 (100 each)
  selected: new Set(),
  holds: loadHolds(), // { [n]: { expiresAt:number } }
};

function pad4(n){ return String(n).padStart(4, "0"); }
function clamp(n,a,b){ return Math.max(a, Math.min(b, n)); }
function now(){ return Date.now(); }

function loadHolds(){
  try{
    const raw = localStorage.getItem("granrifa_holds_v1");
    return raw ? JSON.parse(raw) : {};
  }catch{ return {}; }
}
function saveHolds(){
  localStorage.setItem("granrifa_holds_v1", JSON.stringify(state.holds));
}
function purgeExpired(){
  const t = now();
  let changed = false;
  for (const k of Object.keys(state.holds)){
    if (!state.holds[k]?.expiresAt || state.holds[k].expiresAt <= t){
      delete state.holds[k];
      changed = true;
    }
  }
  if (changed) saveHolds();
}
function isHeld(n){
  purgeExpired();
  return !!state.holds[String(n)];
}
function holdSelected(){
  purgeExpired();
  const expiresAt = now() + HOLD_MS;
  for (const n of state.selected){
    state.holds[String(n)] = { expiresAt };
  }
  saveHolds();
}

function counts(){
  purgeExpired();
  const held = Object.keys(state.holds).length;
  const paid = 0; // sin backend
  const available = 1000 - held - paid;
  return { available, held, paid };
}

function renderStats(){
  const c = counts();
  el("statAvailable").textContent = c.available;
  el("statHeld").textContent = c.held;
  el("statPaid").textContent = c.paid;
}

function ticketStatus(n){
  if (isHeld(n)) return "held";
  return "available";
}

function toggleTicket(n){
  const status = ticketStatus(n);
  if (status !== "available" && !state.selected.has(n)) return;

  if (state.selected.has(n)){
    state.selected.delete(n);
  } else {
    if (state.selected.size >= MAX_PER_ORDER) return;
    if (status !== "available") return;
    state.selected.add(n);
  }
  renderCheckout();
  renderGrid();
}

function renderPages(){
  const container = el("pages");
  container.innerHTML = "";
  for (let i=0;i<10;i++){
    const start = pad4(i*100+1);
    const end = pad4(Math.min(i*100+100, 1000));
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${start}–${end}`;
    if (i === state.page) b.classList.add("active");
    b.addEventListener("click", ()=>{
      state.page = i;
      renderPages();
      renderGrid();
      document.getElementById("ticketGrid").scrollIntoView({behavior:"smooth", block:"start"});
    });
    container.appendChild(b);
  }
}

function msToMMSS(ms){
  const total = Math.max(0, Math.floor(ms/1000));
  const m = Math.floor(total/60);
  const s = total % 60;
  return `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}

function renderGrid(){
  purgeExpired();
  const grid = el("ticketGrid");
  grid.innerHTML = "";

  const start = state.page * 100 + 1;
  const end = Math.min(start + 99, 1000);

  for (let n=start; n<=end; n++){
    const status = ticketStatus(n);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ticket";

    if (status === "available") btn.classList.add("ticket--ok");
    if (status === "held") btn.classList.add("ticket--warn");

    if (state.selected.has(n)) btn.classList.add("ticket--selected");

    const left = document.createElement("span");
    left.textContent = pad4(n);

    const right = document.createElement("small");
    if (status === "held"){
      const expiresAt = state.holds[String(n)].expiresAt;
      right.textContent = "⏳ " + msToMMSS(expiresAt - now());
    } else {
      right.textContent = "✅";
    }

    btn.appendChild(left);
    btn.appendChild(right);

    btn.addEventListener("click", ()=> toggleTicket(n));
    grid.appendChild(btn);
  }
}

function renderCheckout(){
  const total = state.selected.size * PRICE;
  el("totalPrice").textContent = `$${total} MXN`;

  const list = el("selectedList");
  list.innerHTML = "";
  [...state.selected].sort((a,b)=>a-b).forEach(n=>{
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = pad4(n);
    list.appendChild(tag);
  });

  // enable/disable WhatsApp
  const name = el("nameInput").value.trim();
  const phone = el("phoneInput").value.trim();
  el("btnWhatsApp").disabled = !(state.selected.size > 0 && name && phone);
}

function cleanNumeric4(v){
  return (v || "").replace(/\D/g,"").slice(0,4);
}

function selectRange(){
  const a = clamp(parseInt(cleanNumeric4(el("rangeFrom").value),10) || 1, 1, 1000);
  const b = clamp(parseInt(cleanNumeric4(el("rangeTo").value),10) || 1, 1, 1000);
  const lo = Math.min(a,b), hi = Math.max(a,b);

  for (let n=lo; n<=hi; n++){
    if (state.selected.size >= MAX_PER_ORDER) break;
    if (ticketStatus(n) !== "available") continue;
    state.selected.add(n);
  }
  renderCheckout();
  renderGrid();
}

function selectRandom(k){
  purgeExpired();
  const available = [];
  for (let n=1;n<=1000;n++){
    if (ticketStatus(n)==="available") available.push(n);
  }
  if (!available.length) return;
  available.sort(()=>Math.random()-0.5);
  for (const n of available){
    if (state.selected.size >= MAX_PER_ORDER) break;
    if (k<=0) break;
    if (!state.selected.has(n)){
      state.selected.add(n);
      k--;
    }
  }
  renderCheckout();
  renderGrid();
}

function jumpToSearch(){
  const n = clamp(parseInt(cleanNumeric4(el("searchInput").value),10) || 1, 1, 1000);
  state.page = Math.floor((n-1)/100);
  renderPages();
  renderGrid();
  // highlight if within page by selecting temporarily? no, solo scroll.
}

function formatPhoneMX(s){
  s = (s||"").trim();
  if (!s) return "";
  const plus = s.startsWith("+") ? "+" : "";
  const digits = s.replace(/\D/g,"");
  return plus + digits;
}

function buildWhatsAppMessage(){
  const name = el("nameInput").value.trim();
  const phone = formatPhoneMX(el("phoneInput").value.trim());
  const tickets = [...state.selected].sort((a,b)=>a-b).map(pad4).join(", ");
  const total = state.selected.size * PRICE;

  return `Hola 👋\nSoy ${name} y quiero participar en la 🎟️ Gran Rifa.\n\n🔢 Boletos seleccionados: ${tickets}\n💰 Total a pagar: $${total} MXN\n\n📲 Mi número de contacto es este mismo WhatsApp: ${phone}\n\nQuedo pendiente para recibir los métodos de pago y confirmar mi participación.\n¡Gracias! 🙌🍀`;
}

function sendWhatsApp(){
  // aparta los boletos (visual) y abre WhatsApp
  holdSelected();
  renderStats();
  renderGrid();

  const msg = buildWhatsAppMessage();
  const url = `https://wa.me/${PHONE_DEST}?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank");
}

function init(){
  purgeExpired();
  renderStats();
  renderPages();
  renderGrid();
  renderCheckout();

  // live countdown update
  setInterval(()=>{
    renderStats();
    renderGrid();
  }, 1000);

  // inputs
  el("searchInput").addEventListener("input", (e)=> e.target.value = cleanNumeric4(e.target.value));
  el("rangeFrom").addEventListener("input", (e)=> e.target.value = cleanNumeric4(e.target.value));
  el("rangeTo").addEventListener("input", (e)=> e.target.value = cleanNumeric4(e.target.value));

  el("btnGo").addEventListener("click", jumpToSearch);
  el("btnRange").addEventListener("click", selectRange);
  el("btnRand1").addEventListener("click", ()=>selectRandom(1));
  el("btnRand5").addEventListener("click", ()=>selectRandom(5));
  el("btnRand10").addEventListener("click", ()=>selectRandom(10));

  el("nameInput").addEventListener("input", renderCheckout);
  el("phoneInput").addEventListener("input", (e)=>{ e.target.value = formatPhoneMX(e.target.value); renderCheckout(); });

  el("btnWhatsApp").addEventListener("click", sendWhatsApp);
}

document.addEventListener("DOMContentLoaded", init);
