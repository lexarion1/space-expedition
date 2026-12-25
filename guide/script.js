{
const $ = id => document.getElementById(id);
const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + "s"}`;

/* The ship at launch. SHIP is the table in design/city-ship.md: along the ship, across it, module. The front is on the right. */
const small = matchMedia("(max-width:760px)");
const drawShip = () => {
  const R = 52, K = .74, W = R * Math.sqrt(3), DEEP = 22;
  const place = (q, r) => [258 + (q + r / 2) * W, 170 + (r + 1) * R * 1.5 * K];
  const [ax, ay] = place(...SHIP.find(h => h[2] === "Antenna")), way = [[128, 262], [150, 150], [ax - 270, ay - 130], [ax - 15, ay - 30]];
  const along = t => [0, 1].map(i => ((1 - t) ** 3 * way[0][i] + 3 * t * (1 - t) ** 2 * way[1][i] + 3 * t * t * (1 - t) * way[2][i] + t ** 3 * way[3][i]).toFixed(1));
  const box = (x, y, w, h, d, face, top) => `<path d="M${x - w / 2} ${y - h}l${d * .6} ${-d}h${w - d * 1.2}l${d * .6} ${d}z" fill="${top}"/><rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" fill="${face}"/>`;
  const lit = (x, y, nx, ny, s = 4) => Array.from({length: nx * ny}, (_, i) =>
    `<rect x="${x + (i % nx) * (s + 3)}" y="${y + Math.floor(i / nx) * (s + 4)}" width="${s}" height="${s + 1}" fill="${(i * 7) % 5 ? "#ffd2a0" : "#7a5a48"}"/>`).join("");
  const kinds = {
    Homes: (x, y) => box(x - 14, y - 6, 24, 34, 8, "#5b4a4a", "#9a7f74") + lit(x - 23, y - 36, 3, 3) + box(x + 13, y - 2, 28, 22, 9, "#6b5450", "#ab8c7d") + lit(x + 2, y - 20, 4, 2),
    Farm: (x, y) => `<path d="M${x - 32} ${y}v-14a32 21 0 0 1 64 0v14z" fill="#3f7a57"/><path d="M${x - 32} ${y}v-14a32 21 0 0 1 32 -21v35z" fill="#69a876"/>` +
      [-16, 0, 16].map(o => `<path d="M${x + o} ${y}v${-34 + Math.abs(o) * .25}" stroke="#dcefd8" stroke-width="1.5"/>`).join("") + `<path d="M${x - 32} ${y - 13}h64" stroke="#dcefd8" stroke-width="1.5"/>`,
    Reactor: (x, y) => `<ellipse cx="${x}" cy="${y - 22}" rx="46" ry="30" fill="url(#glow)"/><path d="M${x - 24} ${y - 26}v22a24 10 0 0 0 48 0v-22z" fill="#46606a"/><path d="M${x + 6} ${y - 17}v22a24 10 0 0 0 18 -9v-22z" fill="#2e444c"/><ellipse cx="${x}" cy="${y - 26}" rx="24" ry="10" fill="#7d99a3"/><ellipse cx="${x}" cy="${y - 26}" rx="15" ry="6" fill="#ffe3bd"/>`,
    Workshop: (x, y) => `<path d="M${x - 32} ${y}v-20l14 -13v13l14 -13v13l14 -13v13l22 0v20z" fill="#6a5a55"/><path d="M${x - 18} ${y - 33}v13l-14 0zM${x - 4} ${y - 33}v13l-14 0zM${x + 10} ${y - 33}v13l-14 0z" fill="#a98d7e"/><rect x="${x - 24}" y="${y - 13}" width="22" height="13" fill="#ffc68d"/>` + lit(x + 6, y - 13, 3, 1, 5),
    Lab: (x, y) => `<rect x="${x - 27}" y="${y - 12}" width="54" height="13" fill="#4f6873"/><path d="M${x - 24} ${y - 12}a24 24 0 0 1 48 0z" fill="#93b0ba"/><path d="M${x + 4} ${y - 12}v-24a24 24 0 0 1 20 24z" fill="#64828d"/>` + lit(x - 22, y - 9, 6, 1, 4),
    Antenna: (x, y) => `<path d="M${x - 14} ${y}L${x} ${y - 36}L${x + 14} ${y}M${x - 8} ${y - 16}h16" stroke="#93a9b1" stroke-width="3" fill="none"/><path d="M${x - 24} ${y - 58}a26 26 0 0 0 38 30z" fill="#c3d2d7"/><path d="M${x - 5} ${y - 43}l-13 -4" stroke="#eef4f5" stroke-width="2.5"/><circle cx="${x - 19}" cy="${y - 47}" r="4" fill="#ff9b62"/>`,
    Telescope: (x, y) => `<path d="M${x - 14} ${y}l8 -20h12l8 20z" fill="#4f6873"/><g transform="rotate(-32 ${x} ${y - 26})"><rect x="${x - 30}" y="${y - 35}" width="54" height="18" rx="3" fill="#8ea6af"/><rect x="${x - 30}" y="${y - 26}" width="54" height="9" fill="#5f7a85"/><rect x="${x + 22}" y="${y - 38}" width="9" height="24" rx="2" fill="#c3d2d7"/></g>`,
    Empty: (x, y) => [-18, 0, 18].map(o => `<circle cx="${x + o}" cy="${y - 10}" r="2" fill="#6b838c"/>`).join("")
  };
  const corner = i => [Math.sin(i * Math.PI / 3) * R, -Math.cos(i * Math.PI / 3) * R * K];
  const [top, , low, base, left] = [0, 1, 2, 3, 4].map(corner);
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let out = `<defs><radialGradient id="glow"><stop offset="0" stop-color="#ffb070" stop-opacity=".75"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient>
    <linearGradient id="world" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fc4cc"/><stop offset=".55" stop-color="#2d5a69"/><stop offset="1" stop-color="#0b1f27"/></linearGradient></defs>`;
  for (let i = 0; i < 90; i++) out += `<circle cx="${(rnd() * 760).toFixed()}" cy="${(rnd() * 460).toFixed()}" r="${(rnd() * 1.3 + .4).toFixed(1)}" fill="#cfe0e4" opacity="${(rnd() * .6 + .2).toFixed(2)}"/>`;
  out += `<circle cx="104" cy="356" r="92" fill="url(#world)"/><path d="M20 322q84 -30 162 -6M13 366q92 -34 183 -6M28 408q72 -26 146 -4" stroke="#d6e8ec" stroke-width="5" opacity=".22" fill="none"/>
    <path d="M${way[0]}C${way.slice(1).join(" ")}" fill="none" stroke="#ff9b62" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/>
    ${[.15, .35].map(along).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#ff9b62"/>`).join("")}
    <text class="far" x="66" y="250">Cradle</text><text class="far" x="126" y="100">Your orders, ${many(F.delay_none_n, "turn")} old</text>`;
  const names = [];
  [...SHIP].sort((a, b) => a[1] - b[1]).forEach(([q, r, kind]) => {
    const [x, y] = place(q, r), at = p => `${(x + p[0]).toFixed(1)} ${(y + p[1]).toFixed(1)}`;
    out += `<path d="M${at(left)}L${at(base)}L${at(low)}v${DEEP}L${(x + base[0]).toFixed(1)} ${(y + base[1] + DEEP).toFixed(1)}L${(x + left[0]).toFixed(1)} ${(y + left[1] + DEEP).toFixed(1)}z" fill="#152a32"/>
      <path d="M${[0, 1, 2, 3, 4, 5].map(i => at(corner(i))).join("L")}z" fill="${kind === "Empty" ? "#20363f" : "#2c4650"}" stroke="#5d7882" stroke-width="1.5"/><g transform="translate(${x.toFixed(1)} ${(y + 8).toFixed(1)}) scale(.8)">${kinds[kind](0, 0)}</g>`;
    names.push(`<text x="${x.toFixed()}" y="${(y + 25).toFixed()}"${kind === "Empty" ? ' opacity=".6"' : ""}>${kind}</text>`);
  });
  const svg = $("ship");
  svg.setAttribute("viewBox", small.matches ? "204 78 556 330" : "0 0 760 460");
  svg.innerHTML = out + names.join("");
};
drawShip();
small.addEventListener("change", drawShip);

/* The race for an order: what late news does to the countdown. */
const race = delay => {
  const last = F.countdown - delay, end = F.countdown + delay;
  for (const [id, d] of [["race-none", F.delay_none_n], ["race-chain", F.delay_chain_n]]) $(id).setAttribute("aria-pressed", d === delay);
  $("race-track").innerHTML = Array.from({length: end + 1}, (_, t) =>
    `<li class="${t >= delay && t <= last ? "go" : t === F.countdown || t === end ? "end" : ""}">${t}</li>`).join("");
  $("race-say").innerHTML = `You hear of it on turn ${delay}. The last turn to send your answer is turn ${last}, because it also needs ${many(delay, "turn")} to arrive. That leaves <strong>${many(last - delay, "turn")}</strong>. Cradle decides on turn ${F.countdown}, and you hear who won on turn ${end}.`;
};
$("race-track").insertAdjacentHTML("afterend", `<p class="keys"><span><i style="background:var(--mine)"></i>You can answer</span><span><i style="background:var(--ink)"></i>Cradle decides, then you hear it</span></p>`);
$("race-none").onclick = () => race(F.delay_none_n);
$("race-chain").onclick = () => race(F.delay_chain_n);
race(F.delay_none_n);

/* Leaving people: how many live, and what they become. */
const person = alive => `<svg viewBox="0 0 40 44"><path d="M4 42v-9a8 8 0 0 1 16 0v9zM20 42v-9a8 8 0 0 1 16 0v9zM11 32v-7a9 9 0 0 1 18 0v7z" fill="${alive ? "var(--mine)" : "var(--line)"}"/><circle cx="20" cy="9" r="6" fill="${alive ? "var(--mine)" : "var(--line)"}"/></svg>`;
const signed = n => `${n > 0 ? "+" : "\u2212"}${Math.abs(n)}`;
const leave = () => {
  const crews = +$("leave-crews").value, flaws = +$("leave-flaws").value;
  const dead = Math.min(crews, flaws * F.flaw_loss), alive = crews - dead;
  const strong = alive >= F.strong_at, trust = !strong ? F.trust_weak : dead ? F.trust_deaths : F.trust_clean;
  const fate = strong ? "The colony is <strong>strong</strong>. It will ask for help once, and if you answer, it joins you in the war."
    : alive ? "The colony is <strong>struggling</strong>. In the war it stays loyal to Cradle." : "The colony <strong>died</strong>.";
  const grade = crews < F.valid_crews || flaws > F.valid_flaws ? "not valid" : flaws === 0 ? "perfect" : flaws <= F.good_flaws ? "good" : "valid, but not good";
  $("leave-crews-out").textContent = crews;
  $("leave-flaws-out").textContent = flaws;
  $("leave-row").innerHTML = Array.from({length: crews}, (_, i) => person(i < alive)).join("");
  $("leave-say").innerHTML = `${dead ? `${many(dead * F.crew_size, "person", "people")} die.` : "Nobody dies."} ${fate} Your crew’s trust: ${signed(trust)}. As a claim for “Found a colony”: ${grade}.`;
};
$("leave-crews").oninput = $("leave-flaws").oninput = leave;
leave();

/* Which part is on screen. */
const links = [...document.querySelectorAll("nav a")];
const mark = () => {
  const parts = links.map(a => $(a.hash.slice(1)));
  let now = parts.findLastIndex(p => p.getBoundingClientRect().top < innerHeight * .35);
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) now = parts.length - 1;
  links.forEach((a, i) => i === now ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  const a = links[now], nav = a?.parentElement;
  if (a && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - nav.clientWidth / 3;
};
let waiting = false;
addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; mark(); }); } }, {passive: true});
mark();

/* A link to something inside a folded part opens it. */
const unfold = () => { const d = location.hash && $(location.hash.slice(1))?.closest("details"); if (d) d.open = true; };
addEventListener("hashchange", unfold);
unfold();
}
