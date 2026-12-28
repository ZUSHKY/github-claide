// Compte à rebours avant le départ au Japon : le soleil porte le nombre de jours, un point par jour restant.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const GROUND = P("#FFFFFF", "#161618"), INK = P("#1C1C1E", "#F5F5F7"), GRAY = P("#1C1C1EB3", "#F5F5F7B3"), SUN = P("#C8102E", "#CF1F3A"), GONE = P("#1C1C1E26", "#F5F5F733"), WHITE = "#FFFFFF";
const FR = "fr-FR"; // tous les mots du widget sont en français
const cap = s => s[0].toUpperCase() + s.slice(1);
const jours = n => n + (n > 1 ? " jours" : " jour");
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const gray = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });

// « 14:35 », « 14h35 », « 7 » ou « 7:30 pm ». Sans heure valable, le décompte vise minuit, au début du jour du départ.
const clockOf = text => {
  const m = /^\s*(\d{1,2})\s*(?:[:h.]\s*(\d{2})?)?\s*(am|pm)?\s*$/i.exec(text ?? ""); if (!m) return null;
  const h = m[3] ? +m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0) : +m[1], min = +(m[2] ?? 0);
  return h < 24 && min < 60 ? { h, min, says: h + ":" + String(min).padStart(2, "0") } : null;
};
// Tout ce que les tailles affichent. n : jours du calendrier (les points). days : jours pleins, le reste est dans le décompte.
const trip = ctx => {
  const set = settingsOf(ctx), day = dayOf(set.date, ctx.timeZone), n = daysUntil(day, ctx.now, ctx.timeZone), time = clockOf(set.time);
  const at = d => { const p = partsOf(d); return new Date(p.year, p.month - 1, p.n, time?.h ?? 0, time?.min ?? 0).getTime(); };   // l'heure du vol, ce jour-là, en heure locale
  const end = at(day), ahead = end > ctx.now, turn = day - n + (at(day - n) > ctx.now ? 0 : 1);   // turn : le prochain jour où le nombre baisse
  const days = ahead ? day - turn : Math.max(-n, 0), today = !ahead && n >= 0, w = Math.floor(days / 7), d = days % 7;
  return { day, n, ahead, today, days, target: at(turn), turns: ahead ? [turn, turn + 1, turn + 2].filter(x => x <= day).map(at) : [],
    head: ahead ? "Japon dans" : today ? "Japon" : "Japon depuis",
    big: today ? "Jour J" : String(days), unit: today ? "départ" : days > 1 ? "jours" : "jour",
    title: ahead || today ? "Départ au Japon" : "Parti au Japon",
    weeks: today ? "Aujourd’hui" : !days ? "Dernière ligne droite" : [w ? w + (w > 1 ? " semaines" : " semaine") : "", d ? jours(d) : ""].filter(Boolean).join(" et "),
    full: sayDay(day, FR, { day: "numeric", month: "long", year: "numeric" }), weekday: cap(sayDay(day, FR, { weekday: "long" })), hour: time ? " à " + time.says : "" };
};
const number = (v, font = 48) => t(v.big, v.today ? 28 : font, "bold", { color: WHITE, minScale: 0.6, contentTransition: "numericText", accentable: true });
// Heures, minutes et secondes : iOS les fait défiler lui-même.
const ticking = (v, ctx, font, width) => v.ahead ? Text({ timerInterval: [ctx.now, v.target], countsDown: true }, { font, weight: "semibold", color: WHITE, monospacedDigit: true, lineLimit: 1, minScale: 0.8, textAlign: "center", width }) : null;
const inSun = (v, ctx, head, font, width) => VStack({ spacing: 0, width },
  onSun(v.head, head), HStack({ align: "baseline", spacing: 4 }, number(v), v.today ? null : onSun(v.unit)), ticking(v, ctx, font, width));
const onSun = (s, font = 15, o = {}) => t(s, font, "semibold", { color: WHITE, ...o });
const disc = (d, x, y, side) => Path({ d: [["A", (x + d / 2) / side, (y + d / 2) / side, d / 2 / side, 0, 360], ["Z"]], fill: SUN, width: side, height: side }); // le bas du soleil passe sous le bord

// Un point par jour, une colonne par semaine, le dernier point est le départ. Au-delà de 17 semaines : un point par semaine.
const grid = (v, w, h, labels) => {
  const byDay = v.n <= 119, left = Math.max(byDay ? v.n : Math.ceil(v.n / 7), 0), cols = Math.max(12, Math.ceil(left / 7)), total = cols * 7;
  const side = labels && byDay ? 22 : 0, top = labels ? 22 : 0, p = Math.min((w - side) / cols, (h - top) / 7), first = v.day - total + 1;
  const dots = Dots({ data: Array.from({ length: total }, (_, i) => (i >= total - left ? 1 : 0)), rows: 7, gap: 0.35, color: SUN, empty: GONE, today: v.n >= 0 ? total - 1 : undefined, width: cols * p, height: 7 * p, label: byDay ? "Un point par jour avant le départ" : "Un point par semaine avant le départ" });
  if (!labels) return dots;
  if (!byDay) return VStack({ align: "leading", spacing: 0 }, gray("Un point par semaine", 13, { height: top, frameAlign: "topLeading" }), dots);
  const months = Array.from({ length: cols }, (_, c) => { const d = first + c * 7 + 6, m = partsOf(d); return m.n <= 7 && c < cols - 1 ? gray(sayDay(d, FR, { month: "short" }), 13, { fixedSize: true, offset: { x: side + c * p, y: 0 } }) : null; });
  return VStack({ align: "leading", spacing: 0 },
    ZStack({ align: "topLeading", width: side + cols * p, height: top, frameAlign: "topLeading" }, months),
    HStack({ spacing: 0 }, VStack({ spacing: 0, width: side }, Array.from({ length: 7 }, (_, r) => gray(sayDay(first + r, FR, { weekday: "narrow" }), 13, { width: side, height: p, frameAlign: "leading" }))), dots));
};

const hero = (v, ctx, d) => HStack({ spacing: 16, ...LEFT, height: d },
  ZStack({ width: d, height: d }, Circle({ fill: SUN, width: d, height: d }), VStack({ spacing: 0, width: d - 28 }, number(v), onSun(v.unit), ticking(v, ctx, 15, d - 44))),
  VStack({ align: "leading", spacing: 6, ...LEFT }, t(v.title, 17, "semibold"), t(v.weekday + v.hour, 15), t(v.full, 15), gray(v.weeks, 15, { lineLimit: 2 })));

// Taux de change : Coinbase en continu, sinon le taux du jour de la Banque centrale européenne.
const EVERY = 15, STALE = 2 * EVERY * 60000;
const SOURCES = [
  ["Taux du marché", "Coinbase", "https://api.coinbase.com/v2/exchange-rates?currency=EUR", j => j?.data?.rates?.JPY],
  ["Taux du jour, BCE", "Frankfurter", "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=JPY", j => j?.rates?.JPY],
];
const getRate = async ([says, name, url, pick]) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200));
  const rate = Number(pick(await r.json()));
  if (!(rate > 0)) throw new Error("No rate from " + name);
  return { rate, says };
};
const euro = rate => "1 € = " + (rate ? new Intl.NumberFormat(FR, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rate) : "–") + " ¥";
const refresh = o => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Actualiser le taux", font: 17, color: GRAY, width: 32, height: 32, ...o }));
// Taille moyenne : une seule ligne. Un taux ancien porte son heure, ou son jour s'il date d'avant aujourd'hui.
const rateLine = ctx => {
  const { rate, at } = ctx.state, zone = ctx.timeZone, sameDay = dayOf(at, zone) === dayOf(ctx.now, zone);
  const when = rate && ctx.now - at > STALE ? formatOf(FR, { timeZone: zone, ...(sameDay ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit" }) }).format(new Date(at)) : null;
  return HStack({ spacing: 8, ...LEFT }, t(euro(rate), 13, "semibold", { contentTransition: "numericText" }), when ? gray(when, 13) : null);
};
const rateRow = ctx => {
  const { rate, says, at } = ctx.state, old = rate && ctx.now - at > STALE;
  return HStack({ spacing: 12, ...LEFT }, Icon("currency-jpy", { font: 17, color: INK }),
    VStack({ align: "leading", spacing: 6, ...LEFT },
      t(euro(rate), 15, "semibold", { contentTransition: "numericText" }),
      old ? Text({ date: at, style: "relative" }, { font: 15, color: GRAY, lineLimit: 1 }) : gray(rate ? says : "Taux en attente")),
    refresh({ frameAlign: "trailing" }));
};

const facts = (v, ctx) => {
  const h = 9 + new Date(v.day * DAY).getTimezoneOffset() / 60, a = String(Math.abs(h)).replace(".", ",");
  const fact = (icon, title, line) => HStack({ spacing: 12, ...LEFT }, Icon(icon, { font: 17, color: INK }), VStack({ align: "leading", spacing: 6, ...LEFT }, t(title, 15, "semibold"), gray(line)));
  return VStack({ align: "leading", spacing: 16 },
    fact("clock", h ? a + " h de " + (h > 0 ? "plus" : "moins") + " qu’ici" : "Même heure qu’ici", "Heure du Japon le jour du départ"),
    rateRow(ctx),
    fact("phone", "110 police, 119 secours", "Numéros d’urgence sur place"));
};

widget = {
  layout: 2,
  settings: { date: { title: "Date du départ", type: "date", default: "2027-03-17" }, time: { title: "Heure du vol", type: "text", default: "14:35" } },
  initialState: { rate: null, says: "", at: 0 },
  refreshMinutes: EVERY,
  async load(ctx) {
    let got;
    try { got = await getRate(SOURCES[0]); } catch { got = await getRate(SOURCES[1]); }
    Object.assign(ctx.state, got, { at: ctx.now });
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"], large: ["refresh"] }, // le taux est affiché en moyenne et en très grande taille
  timeline(ctx) {
    const v = trip(ctx), stale = ctx.state.at + STALE;
    const all = [stale, ...v.turns].filter(at => at > ctx.now).map(at => ({ at: at + 1000, state: {} })).concat(midnights(ctx.now)).sort((a, b) => a.at - b.at);
    return all.filter((e, i) => !i || e.at - all[i - 1].at > 2000);
  },
  relevantNow(ctx) { const { n } = trip(ctx); return n === 0 || n === 1; },
  lockScreen: {
    circular: ctx => { const v = trip(ctx); return VStack({ spacing: 0 }, Text(v.today ? "J" : v.big, { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 }), Text(v.unit, { font: 13, lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const v = trip(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(v.title, { font: 15, weight: "semibold", lineLimit: 1 }), Text(v.today ? "Aujourd’hui" : !v.ahead ? "Depuis " + jours(v.days) : v.days ? "Dans " + jours(v.days) : "Dans moins de 24 h", { font: 15, lineLimit: 1 }), Text(v.full, { font: 15, color: "secondary", lineLimit: 1, minScale: 0.8 })); },
    inline: ctx => { const v = trip(ctx); return Text(v.today ? "Japon : c’est le jour J" : v.ahead && !v.days ? "Japon dans moins de 24 h" : v.head + " " + jours(v.days)); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, v = trip(ctx), root = { containerBackground: { linear: [GROUND, GROUND] }, tint: SUN, color: INK, lineGap: 3, ...FULL };
    const bleed = { ...root, fullBleed: true, padding: 0, align: "topLeading", frameAlign: "topLeading" };
    if (f === "small") return ZStack(bleed, disc(180, ctx.width / 2 - 90, 14, ctx.width),
      VStack({ spacing: 0, width: ctx.width, height: ctx.height, padding: { top: 26, bottom: 20, horizontal: 20 } }, inSun(v, ctx, 13, 15, 122), Spacer({ minLength: 0 }), onSun(v.full, 13, { weight: "regular", minScale: 0.8 })));
    if (f === "medium") return ZStack(bleed, disc(180, -20, 14, ctx.height),
      HStack({ spacing: 0, width: ctx.width, height: ctx.height },
        VStack({ spacing: 0, width: 141, height: ctx.height, padding: { top: 30 } }, inSun(v, ctx, 15, 20, 110)),
        VStack({ align: "leading", spacing: 8, ...FULL, frameAlign: "topLeading", padding: { top: 20, bottom: 20, leading: 31, trailing: 20 } },
          t(v.full, 15, "semibold", { minScale: 0.87 }), gray(v.weeks, 13), HStack({ spacing: 8, ...LEFT, height: 47 }, grid(v, ctx.width - 232, 47), Spacer({ minLength: 0 }), refresh({ frameAlign: "trailing" })), rateLine(ctx))));
    if (f === "extraWide") return HStack({ ...root, padding: 4, spacing: 32 },
      ZStack({ ...FULL }, Circle({ fill: SUN, width: 300, height: 300 }), VStack({ spacing: 4 }, onSun(v.head, 20), number(v), onSun(v.unit, 20), ticking(v, ctx, 34, 220))),
      VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "leading" }, t(v.weekday + " " + v.full, 20, "semibold"), gray(v.weeks + (v.hour ? ", vol" + v.hour : ""), 17), Spacer({ minLength: 12 }), grid(v, 335, 215, true)));
    const top = [hero(v, ctx, 124), Spacer({ minLength: 12 }), grid(v, ctx.width - 40, 178, true)];
    return VStack({ ...root, padding: 4, align: "leading", spacing: 0 }, top, f === "extraLarge" ? [Spacer({ minLength: 16 }), facts(v, ctx)] : null);
  },
};
