import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  ExternalLink,
  Info,
  Layers,
  Moon,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  Telescope,
  TrendingUp,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { variantLabel } from "../core/market.js";
import "./styles.css";

const api = window.market;
const nf = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });
const fmt = (value) =>
  value == null || !Number.isFinite(value) ? "—" : nf.format(value);
const age = (timestamp) => {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  return seconds < 60
    ? `${seconds}s fa`
    : seconds < 3600
      ? `${Math.floor(seconds / 60)} min fa`
      : `${Math.floor(seconds / 3600)} h fa`;
};
const initials = (name) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
const titles = {
  deals: [
    "Trova il tuo prossimo affare.",
    "Prezzi sotto la media. Più valore per i tuoi platini.",
  ],
  liquidity: [
    "Il mercato, in movimento.",
    "Domanda attuale e volumi dichiarati, per scegliere con più contesto.",
  ],
  watchlist: [
    "Il tuo radar personale.",
    "Gli oggetti che segui ricevono priorità di aggiornamento.",
  ],
  catalog: [
    "Esplora tutto il catalogo.",
    "Cerca un oggetto, controlla il mercato e aggiungilo alla watchlist.",
  ],
  settings: [
    "Il desk, a modo tuo.",
    "Scegli il mercato e definisci cosa rende interessante un’offerta.",
  ],
};

function App() {
  const [state, setState] = useState(null),
    [view, setView] = useState("deals");
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("all"),
    [page, setPage] = useState(0);
  const [offerSort, setOfferSort] = useState("discount");
  const [darkTheme, setDarkTheme] = useState(false);
  useEffect(() => {
    const preference = state?.settings.theme || "system";
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark =
        preference === "dark" || (preference === "system" && media.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      setDarkTheme(dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [state?.settings.theme]);
  const [listing, setListing] = useState({ rows: [], total: 0 }),
    [catalog, setCatalog] = useState([]);
  const [selected, setSelected] = useState(null),
    [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(""),
    [quote, setQuote] = useState(null),
    [copying, setCopying] = useState(false),
    [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null),
    [globalQuery, setGlobalQuery] = useState(""),
    [globalResults, setGlobalResults] = useState([]);
  const [clock, setClock] = useState(Date.now()),
    [fatal, setFatal] = useState(null);
  const requestId = useRef(0),
    detailId = useRef(0),
    toastTimer = useRef(null),
    previousContext = useRef(null);
  const inform = (message, error = false) => {
    setToast({ message, error });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 6500);
  };
  useEffect(() => {
    if (!api) {
      setFatal(
        "Apri l’app desktop con npm run dev oppure con l’eseguibile Windows.",
      );
      return;
    }
    api
      .state()
      .then(setState)
      .catch((e) => setFatal(e.message));
    const unsubscribe = api.subscribe(setState);
    const timer = setInterval(() => {
      setClock(Date.now());
      api
        .state()
        .then(setState)
        .catch(() => {});
    }, 15000);
    return () => {
      unsubscribe();
      clearInterval(timer);
      clearTimeout(toastTimer.current);
    };
  }, []);
  const context =
    state &&
    `${state.mode}:${state.settings.platform}:${state.settings.crossplay}:${state.settings.ingameOnly}:${state.settings.ownName}`;
  useEffect(() => {
    if (!context) return;
    if (previousContext.current && previousContext.current !== context) {
      setSelected(null);
      setDetail(null);
      setQuote(null);
      setPage(0);
      detailId.current++;
    }
    previousContext.current = context;
  }, [context]);
  useEffect(() => {
    setPage(0);
  }, [view, query, category, offerSort]);
  useEffect(() => {
    if (!state || view === "settings") return;
    const id = ++requestId.current;
    const timer = setTimeout(
      () => {
        if (view === "catalog")
          api
            .search(query)
            .then((items) => {
              if (id === requestId.current) setCatalog(items);
            })
            .catch((e) => inform(e.message, true));
        else
          api
            .rows({ view, query, category, page, sort: offerSort })
            .then((result) => {
              if (id !== requestId.current) return;
              setListing(result);
              if (!selected && result.rows.length)
                selectItem(result.rows[0].item.slug, result.rows[0].variantKey);
              else if (
                selected &&
                result.rows.some(
                  (a) =>
                    a.item.slug === selected.slug &&
                    a.variantKey === selected.variantKey,
                )
              ) {
                api
                  .detail({ ...selected })
                  .then((value) => {
                    if (id === requestId.current) setDetail(value);
                  })
                  .catch(() => {});
              }
            })
            .catch((e) => inform(e.message, true));
      },
      query ? 180 : 0,
    );
    return () => clearTimeout(timer);
  }, [
    state?.generatedAt,
    view,
    query,
    category,
    page,
    offerSort,
    selected?.slug,
    selected?.variantKey,
  ]);
  useEffect(() => {
    if (!globalQuery.trim() || !state) {
      setGlobalResults([]);
      return;
    }
    let active = true;
    const timer = setTimeout(
      () =>
        api
          .search(globalQuery)
          .then((r) => {
            if (active) setGlobalResults(r.slice(0, 7));
          })
          .catch(() => {}),
      180,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [globalQuery, state?.catalogCount]);

  async function selectItem(slug, variantKey = null, refresh = false) {
    const id = ++detailId.current;
    setSelected({ slug, variantKey });
    setBusy("detail");
    try {
      const result = await api.detail({ slug, variantKey, refresh });
      if (id !== detailId.current) return;
      setDetail(result);
      if (result.analysis)
        setSelected({ slug, variantKey: result.analysis.variantKey });
    } catch (e) {
      if (id === detailId.current) {
        setDetail(null);
        inform(e.message, true);
      }
    } finally {
      if (id === detailId.current) setBusy("");
    }
  }
  async function execute(label, action) {
    setBusy(label);
    try {
      const result = await action();
      if (result?.settings) setState(result);
    } catch (e) {
      inform(e.message, true);
    } finally {
      setBusy("");
    }
  }
  async function trade(analysis, intent, orderId = null) {
    await execute("trade", async () => {
      const result = await api.prepareTrade({
        slug: analysis.item.slug,
        variantKey: analysis.variantKey,
        intent,
        orderId,
      });
      setQuote(result);
      setCopied(false);
    });
  }
  async function copyQuote() {
    setCopying(true);
    try {
      await api.copyTrade(quote.token);
      setCopied(true);
      inform("Messaggio copiato. Puoi incollarlo manualmente nella chat.");
    } catch (e) {
      inform(e.message, true);
    } finally {
      setCopying(false);
    }
  }
  const switchView = (next) => {
    setView(next);
    setQuery("");
    setCategory("all");
    setPage(0);
  };
  const nav = [
    {
      key: "deals",
      icon: Telescope,
      label: "Opportunità",
      count: state?.dealsCount,
    },
    { key: "liquidity", icon: BarChart3, label: "Liquidità" },
    {
      key: "watchlist",
      icon: Star,
      label: "Watchlist",
      count: state?.watchlist.length,
    },
    { key: "catalog", icon: Layers, label: "Catalogo" },
  ];
  if (fatal)
    return (
      <div className="fatal">
        <TriangleAlert size={32} />
        <h1>Avvio non riuscito</h1>
        <p>{fatal}</p>
      </div>
    );
  if (!state)
    return (
      <div className="fatal">
        <div className="logo-mark">W</div>
        <h2>Preparazione del trading desk…</h2>
      </div>
    );
  const a = detail?.analysis;
  const statusLabel =
    state.mode === "demo"
      ? "DEMO"
      : state.error
        ? "API NON DISPONIBILI"
        : state.loading
          ? "CONNESSIONE"
          : state.enabled && state.lastRecentAt
            ? "LIVE"
            : state.enabled
              ? "IN AVVIO"
              : "IN PAUSA";
  const coveragePercent = state.scanPoolCount
    ? (state.coverage / state.scanPoolCount) * 100
    : 0;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo-mark">
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path
                d="m5 9 5.5 15L16 9l5.5 15L27 9M10.5 5 16 20l5.5-15"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <strong>
              warframe<span>CB&S</span>
            </strong>
            <small>INDEPENDENT TRADING DESK</small>
          </div>
        </div>
        <div className="workspace-label">
          WORKSPACE <span>01</span>
        </div>
        <nav aria-label="Navigazione principale">
          {nav.map(({ key, icon: Icon, label, count }) => (
            <button
              key={key}
              className={`nav-item ${view === key ? "active" : ""}`}
              onClick={() => switchView(key)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {count > 0 && <b>{count}</b>}
              {view === key && <ChevronRight size={15} />}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="note-orbit">
            <Activity size={24} />
          </div>
          <strong>
            Un passo avanti.
            <br />
            Un platino alla volta.
          </strong>
          <p>
            Osserva il mercato.
            <br />
            Scegli il tuo scambio.
          </p>
          <div className="note-rule" />
          <span>
            <ShieldCheck size={13} /> Nessun accesso al gioco
          </span>
        </div>
        <div className="sidebar-bottom">
          <button
            className={`nav-item ${view === "settings" ? "active" : ""}`}
            onClick={() => switchView("settings")}
          >
            <Settings size={18} />
            <span>Impostazioni</span>
          </button>
          <div className="user-pill">
            <div className="avatar">
              {state.settings.ownName ? initials(state.settings.ownName) : "T"}
            </div>
            <div>
              <strong>{state.settings.ownName || "Il tuo trading desk"}</strong>
              <small>
                {state.settings.platform.toUpperCase()}{" "}
                {state.settings.crossplay
                  ? "· Crossplay"
                  : "· Mercato dedicato"}
              </small>
            </div>
            <span className="user-dot" />
          </div>
          <div className="sidebar-version">
            COMPANION v{state.version} <span>↗</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <ChevronRight size={14} />
            <strong>
              {titles[view][0].split(",")[0].startsWith("Il desk")
                ? "Impostazioni"
                : nav.find((n) => n.key === view)?.label}
            </strong>
          </div>
          <div className="global-search">
            <Search size={16} />
            <input
              aria-label="Cerca nel catalogo"
              placeholder="Cerca un oggetto nel catalogo…"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
            />
            <kbd>⌕</kbd>
            {globalQuery && (
              <button
                className="icon-btn"
                aria-label="Chiudi ricerca"
                onClick={() => setGlobalQuery("")}
              >
                <X size={14} />
              </button>
            )}
            {globalQuery && (
              <div className="search-results">
                {globalResults.length ? (
                  globalResults.map((i) => (
                    <button
                      key={i.id}
                      onClick={() => {
                        selectItem(i.slug);
                        setGlobalQuery("");
                        if (view === "settings") switchView("catalog");
                      }}
                    >
                      <ItemBadge item={i} />
                      <span>{i.name}</span>
                      <ArrowUpRight size={15} />
                    </button>
                  ))
                ) : (
                  <p>
                    {state.catalogCount
                      ? "Nessun oggetto trovato."
                      : "Il catalogo sarà disponibile dopo la connessione alle API."}
                  </p>
                )}
              </div>
            )}
          </div>
          <button
            className="icon-btn theme-toggle"
            aria-label={darkTheme ? "Attiva tema chiaro" : "Attiva tema scuro"}
            title={darkTheme ? "Tema chiaro" : "Tema scuro"}
            disabled={Boolean(busy)}
            onClick={() =>
              execute("theme", () =>
                api.settings({ theme: darkTheme ? "light" : "dark" }),
              )
            }
          >
            {darkTheme ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <span
            className={`status-pill ${state.mode === "demo" ? "demo" : state.error ? "error" : state.enabled ? "" : "paused"}`}
          >
            <i />
            {statusLabel}
          </span>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span /> MARKET INTELLIGENCE
              </div>
              <h1>{titles[view][0]}</h1>
              <p>{titles[view][1]}</p>
            </div>
            <div className="heading-actions">
              <span className="platform-tag">
                {state.settings.platform.toUpperCase()}
                {state.settings.crossplay && " + CROSSPLAY"}
              </span>
              <button
                className="btn secondary"
                disabled={Boolean(busy) || state.loading}
                onClick={() =>
                  execute("control", () =>
                    api.control(state.enabled ? "pause" : "resume"),
                  )
                }
              >
                {state.enabled ? <Pause size={15} /> : <Play size={15} />}{" "}
                {state.enabled
                  ? "Pausa"
                  : state.error
                    ? "Riprova"
                    : "Avvia monitor"}
              </button>
            </div>
          </div>
          {state.mode === "demo" && (
            <div className="banner demo-banner">
              <Info size={17} />
              <div>
                <strong>Stai esplorando la modalità demo.</strong> Dati
                simulati, nessun prezzo reale.
              </div>
              <button
                disabled={Boolean(busy)}
                onClick={() => execute("mode", () => api.mode("live"))}
              >
                Passa a Live <ArrowRight size={14} />
              </button>
            </div>
          )}
          {state.error && (
            <div className="banner error-banner">
              <TriangleAlert size={19} />
              <div>
                <strong>Il mercato live non è disponibile.</strong>
                <span>{state.error.message}</span>
              </div>
              <button
                disabled={Boolean(busy)}
                onClick={() => execute("mode", () => api.mode("demo"))}
              >
                Esplora la demo <ArrowRight size={14} />
              </button>
            </div>
          )}
          {state.warning && !state.error && (
            <div className="subtle-warning">
              <Info size={14} />
              {state.warning}
            </div>
          )}
          {view === "settings" ? (
            <SettingsPanel
              settings={state.settings}
              demo={state.mode === "demo"}
              onSave={(patch) =>
                execute("settings", async () => {
                  const result = await api.settings(patch);
                  inform("Impostazioni aggiornate.");
                  return result;
                })
              }
              busy={busy}
            />
          ) : (
            <>
              <section className="kpi-grid" aria-label="Panoramica del mercato">
                <Kpi
                  icon={Telescope}
                  label={
                    state.mode === "demo"
                      ? "Opportunità demo"
                      : "Opportunità attuali"
                  }
                  value={fmt(state.dealsCount)}
                  note={`Sconto minimo ${state.settings.minDiscount}%`}
                  accent="green"
                />
                <Kpi
                  icon={ArrowDownRight}
                  label="Miglior sconto"
                  value={
                    state.bestDiscount == null
                      ? "—"
                      : `${fmt(state.bestDiscount)}%`
                  }
                  note="Rispetto al riferimento indicato"
                  accent="blue"
                />
                <Kpi
                  icon={Activity}
                  label="Ordini d’acquisto"
                  value={fmt(state.demandCount)}
                  note="Compratori online · per variante"
                  accent="purple"
                />
                <Kpi
                  icon={Database}
                  label={
                    state.settings.scanMode === "focused"
                      ? "Oggetti nel ciclo rapido"
                      : "Catalogo controllato"
                  }
                  value={
                    <>
                      {fmt(state.coverage)}
                      <small> / {fmt(state.scanPoolCount)}</small>
                    </>
                  }
                  note={`Valore minimo ${state.settings.minValue} pl · ciclo ${state.cycle}`}
                  accent="orange"
                />
              </section>
              <div className="desk-layout">
                <section className="market-panel panel">
                  <div className="panel-title">
                    <div>
                      <h2>
                        {view === "deals"
                          ? "Venditori sotto prezzo"
                          : view === "liquidity"
                            ? "Gli oggetti più liquidi"
                            : view === "watchlist"
                              ? "Sotto osservazione"
                              : "Tutti gli oggetti"}{" "}
                        <span className="count-badge">
                          {view === "catalog"
                            ? fmt(state.catalogCount)
                            : fmt(listing.total)}
                        </span>
                      </h2>
                      <p>
                        {view === "deals"
                          ? "Offerte online con venditore, risparmio e confronto di prezzo"
                          : view === "liquidity"
                            ? "Ordinate per domanda, volumi e spread disponibili"
                            : view === "watchlist"
                              ? "Controlli prioritari, fino ai limiti della coda"
                              : "Fino a 60 risultati · affina la ricerca per trovarne altri"}
                      </p>
                    </div>
                    {view !== "catalog" && (
                      <button
                        title="Esporta CSV"
                        aria-label="Esporta CSV"
                        className="icon-btn export-btn"
                        onClick={() =>
                          execute("export", () =>
                            api.exportCsv({
                              view,
                              query,
                              category,
                              sort: offerSort,
                            }),
                          )
                        }
                      >
                        <Download size={17} />
                      </button>
                    )}
                  </div>
                  <div className="table-tools">
                    <div className="category-tabs">
                      {[
                        ["all", "Tutti"],
                        ["prime", "Prime"],
                        ["mod", "Mod"],
                        ["arcane", "Arcane"],
                      ].map(([key, label]) => (
                        <button
                          key={key}
                          className={category === key ? "selected" : ""}
                          onClick={() => setCategory(key)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      className="filter-button"
                      onClick={() => switchView("settings")}
                    >
                      <SlidersHorizontal size={14} />
                      <span>Filtri</span>
                    </button>
                  </div>
                  {view === "deals" && (
                    <BargainFilters
                      settings={state.settings}
                      sort={offerSort}
                      onSort={setOfferSort}
                      busy={busy}
                      onSave={(patch) =>
                        execute("filters", async () => {
                          const result = await api.settings(patch);
                          inform("Ricerca offerte aggiornata.");
                          return result;
                        })
                      }
                    />
                  )}
                  <div className="inline-search">
                    <Search size={15} />
                    <input
                      aria-label="Filtra oggetti"
                      placeholder={
                        view === "deals"
                          ? "Oggetto o venditore…"
                          : "Filtra per nome…"
                      }
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {query && (
                      <button
                        className="icon-btn"
                        aria-label="Svuota filtro"
                        onClick={() => setQuery("")}
                      >
                        <X size={14} />
                      </button>
                    )}
                    <span>
                      {view === "catalog"
                        ? "CATALOGO"
                        : state.mode === "demo"
                          ? "SIMULAZIONE"
                          : "MERCATO"}
                    </span>
                  </div>
                  {view === "catalog" ? (
                    <div className="catalog-list">
                      {catalog
                        .filter(
                          (i) =>
                            category === "all" ||
                            (category === "prime"
                              ? i.slug.includes("_prime_")
                              : i.tags.includes(category)),
                        )
                        .map((i) => (
                          <div
                            className={`catalog-row ${selected?.slug === i.slug ? "selected-row" : ""}`}
                            key={i.id}
                          >
                            <button
                              className="catalog-item"
                              onClick={() => selectItem(i.slug)}
                            >
                              <ItemBadge item={i} />
                              <span>
                                <strong>{i.name}</strong>
                                <small>
                                  {i.analyzed
                                    ? "Mercato controllato"
                                    : "Controlla ora"}
                                </small>
                              </span>
                            </button>
                            <button
                              className={`icon-btn ${i.watched ? "starred" : ""}`}
                              aria-label={`Segui ${i.name}`}
                              onClick={() =>
                                execute("watch", () => api.watch(i.slug))
                              }
                            >
                              <Star
                                size={17}
                                fill={i.watched ? "currentColor" : "none"}
                              />
                            </button>
                            <ChevronRight size={16} />
                          </div>
                        ))}
                      {!catalog.length && (
                        <Empty
                          state={state}
                          view={view}
                          onDemo={() => execute("mode", () => api.mode("demo"))}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table
                        className={view === "deals" ? "bargains-table" : ""}
                      >
                        <thead>
                          <tr>
                            <th>OGGETTO</th>
                            {view === "deals" && <th>VENDITORE</th>}
                            <th>
                              PREZZO <small>pl / unità</small>
                            </th>
                            <th>
                              RIFERIMENTO <small>fonte indicata sotto</small>
                            </th>
                            <th>
                              {view === "liquidity" ? "LIQUIDITÀ" : "SCONTO"}
                            </th>
                            {view === "deals" && (
                              <th>
                                RISPARMIO<small>pl / lotto</small>
                              </th>
                            )}
                            <th aria-label="Azioni" />
                          </tr>
                        </thead>
                        <tbody>
                          {listing.rows.map((row) => (
                            <tr
                              key={row.id}
                              className={`${selected?.slug === row.item.slug && selected?.variantKey === row.variantKey ? "selected-row" : ""} ${row.stale ? "stale-row" : ""}`}
                              onClick={() =>
                                selectItem(row.item.slug, row.variantKey)
                              }
                            >
                              <td>
                                <div className="item-cell">
                                  <ItemBadge item={row.item} />
                                  <div>
                                    <button
                                      className="item-name"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        selectItem(
                                          row.item.slug,
                                          row.variantKey,
                                        );
                                      }}
                                    >
                                      {row.item.name}
                                    </button>
                                    <small>
                                      {row.variantLabel}{" "}
                                      {state.watchlist.includes(
                                        row.item.slug,
                                      ) && (
                                        <Star size={10} fill="currentColor" />
                                      )}
                                    </small>
                                  </div>
                                </div>
                              </td>
                              {view === "deals" && (
                                <td className="seller-cell">
                                  <strong className="seller-name">
                                    {row.bestSell.user.name}
                                  </strong>
                                  <small>
                                    {row.bestSell.user.status === "ingame"
                                      ? "● In gioco"
                                      : "● Online"}{" "}
                                    · {age(row.updatedAt)}
                                  </small>
                                </td>
                              )}
                              <td>
                                <strong className="price">
                                  {fmt(row.bestSell?.unitPrice)} <span>pl</span>
                                </strong>
                                <small>
                                  {row.stale
                                    ? "Da aggiornare"
                                    : row.bestSell?.user.status === "ingame"
                                      ? "● In gioco"
                                      : row.bestSell
                                        ? "● Online"
                                        : "Solo domanda"}
                                </small>
                              </td>
                              <td>
                                <strong className="average">
                                  {fmt(row.average ?? row.reference)}
                                  {(row.average != null ||
                                    row.reference != null) && <span> pl</span>}
                                </strong>
                                <small>
                                  {row.average == null && row.reference
                                    ? "Mediana altre inserzioni"
                                    : row.dailyVolume != null
                                      ? `Media 7g legacy · ${fmt(row.dailyVolume)} u/g`
                                      : "Storico assente"}
                                </small>
                              </td>
                              <td>
                                {view === "liquidity" ? (
                                  <Liquidity value={row.liquidity} />
                                ) : (
                                  <>
                                    <span
                                      className={`discount ${row.discount >= 20 ? "good" : ""}`}
                                    >
                                      {row.discount == null
                                        ? "—"
                                        : `${row.discount > 0 ? "−" : "+"}${fmt(Math.abs(row.discount))}%`}
                                    </span>
                                    <small>
                                      {row.referenceKind === "asking"
                                        ? "su inserzioni"
                                        : row.referenceKind === "closed"
                                          ? "su riferimento storico"
                                          : "Riferimento assente"}
                                    </small>
                                  </>
                                )}
                              </td>
                              {view === "deals" && (
                                <td className="saving-cell">
                                  <strong>
                                    {fmt(row.saving * row.variant.perTrade)}{" "}
                                    <span>pl</span>
                                  </strong>
                                  <small>
                                    {row.variant.perTrade > 1
                                      ? `${row.variant.perTrade} unità · totale ${fmt(row.bestSell.platinum)} pl`
                                      : "1 unità"}
                                  </small>
                                </td>
                              )}
                              <td>
                                <button
                                  className="buy-btn"
                                  disabled={
                                    !row.bestSell ||
                                    row.stale ||
                                    busy === "trade"
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    trade(row, "buy", row.bestSell.id);
                                  }}
                                >
                                  Buy <ArrowUpRight size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!listing.rows.length && (
                        <Empty
                          state={state}
                          view={view}
                          onDemo={() => execute("mode", () => api.mode("demo"))}
                        />
                      )}
                    </div>
                  )}
                  <div className="table-footer">
                    <span>
                      {view === "catalog"
                        ? `${catalog.length} risultati visualizzati`
                        : listing.total
                          ? `${page * 30 + 1}–${Math.min((page + 1) * 30, listing.total)} di ${listing.total} ${view === "deals" ? "offerte" : "varianti"}`
                          : "In attesa di dati"}
                    </span>
                    {view !== "catalog" && (
                      <div className="pagination">
                        <button
                          className="icon-btn"
                          aria-label="Pagina precedente"
                          disabled={page === 0}
                          onClick={() => setPage((p) => p - 1)}
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <span>{page + 1}</span>
                        <button
                          className="icon-btn"
                          aria-label="Pagina successiva"
                          disabled={(page + 1) * 30 >= listing.total}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </section>
                <DetailPanel
                  detail={detail}
                  selected={selected}
                  state={state}
                  busy={busy}
                  clock={clock}
                  onVariant={(key) => selectItem(detail.item.slug, key)}
                  onRefresh={() =>
                    selected &&
                    selectItem(selected.slug, selected.variantKey, true)
                  }
                  onWatch={() =>
                    execute("watch", () => api.watch(detail.item.slug))
                  }
                  onTrade={trade}
                  onOpen={() =>
                    execute("open", () => api.openItem(detail.item.slug))
                  }
                />
              </div>
              <div className="coverage-panel">
                <div className="scan-icon">
                  <Radio size={19} />
                </div>
                <div className="scan-info">
                  <strong>
                    {state.mode === "demo"
                      ? "Aperta una simulazione del mercato"
                      : state.enabled
                        ? "Il tuo radar sta lavorando"
                        : "Monitoraggio in pausa"}{" "}
                    <span>{state.mode === "live" ? "API v2" : "DEMO"}</span>
                  </strong>
                  <p>
                    {state.mode === "demo"
                      ? "Prova grafici, varianti, Buy e Flash sell. Tutti i valori e i giocatori sono fittizi."
                      : state.lastItem
                        ? `Ultimo oggetto: ${state.lastItem}. ${state.settings.scanMode === "focused" ? `Ricerca rapida su ${state.scanPoolCount} oggetti; valore minimo ${state.settings.minValue} pl.` : "Catalogo completo a rotazione."}`
                        : state.settings.scanMode === "focused"
                          ? `Ricerca rapida: fino a ${state.settings.scanLimit} oggetti attivi più watchlist. Valore minimo ${state.settings.minValue} pl.`
                          : "Catalogo completo a rotazione, con priorità a ordini recenti e watchlist."}
                  </p>
                  {state.mode === "live" && (
                    <p className="scan-estimate">
                      {state.enabled
                        ? `Tempo residuo stimato: ~${Math.max(1, Math.ceil(state.estimatedRemainingMs / 60000))} min. `
                        : ""}
                      {state.lastSuccessfulRequestAt
                        ? `Ultima risposta API: ${age(state.lastSuccessfulRequestAt)}.`
                        : "In attesa della prima risposta API."}
                    </p>
                  )}
                </div>
                <div className="scan-progress">
                  <div>
                    <span>Copertura ciclo {state.cycle}</span>
                    <strong>{fmt(coveragePercent)}%</strong>
                  </div>
                  <div className="progress-track">
                    <i style={{ width: `${coveragePercent}%` }} />
                  </div>
                </div>
              </div>
              <div className="method-note">
                <Info size={14} />
                <p>
                  I volumi sono chiusure dichiarate su warframe.market; la
                  liquidità è una stima. Gli ordini spariti non vengono
                  conteggiati come vendite. I messaggi richiedono sempre l’invio
                  manuale.
                </p>
              </div>
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>
            <ShieldCheck size={13} /> Nessuna lettura o scrittura della memoria
            di Warframe
          </span>
          <span>
            Uno strumento indipendente · Non affiliato a Digital Extremes o
            warframe.market
          </span>
        </footer>
      </div>
      {busy === "trade" && (
        <div className="floating-progress">
          <RefreshCw size={15} className="spin" /> Ricontrollo prezzo e
          disponibilità…
        </div>
      )}
      {quote && (
        <div
          className="modal-backdrop"
          onClick={() => !copying && setQuote(null)}
        >
          <section
            className="trade-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Messaggio di scambio"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-btn"
              aria-label="Chiudi messaggio"
              onClick={() => setQuote(null)}
              disabled={copying}
            >
              <X size={19} />
            </button>
            <div
              className={`modal-symbol ${quote.intent === "sell" ? "flash" : ""}`}
            >
              {quote.intent === "buy" ? (
                <ArrowDownRight size={25} />
              ) : (
                <Zap size={25} />
              )}
            </div>
            <div className="eyebrow">
              {quote.demo
                ? "SIMULAZIONE · NESSUNO SCAMBIO REALE"
                : "ORDINE RICONTROLLATO"}
            </div>
            <h2>
              {quote.intent === "buy"
                ? "Il tuo messaggio di acquisto."
                : "Pronto per il Flash sell."}
            </h2>
            <p>
              Controlla i dettagli e copia il messaggio. L’invio resta a te.
            </p>
            <div className="trade-summary">
              <div>
                <small>OGGETTO</small>
                <strong>{quote.itemName}</strong>
                <span>{variantLabel(quote.order.variant)}</span>
              </div>
              <div className="trade-price">
                <strong>
                  {fmt(quote.order.platinum)}
                  <span> pl</span>
                </strong>
                <small>
                  {quote.order.variant.perTrade}{" "}
                  {quote.order.variant.perTrade > 1
                    ? "unità nel lotto"
                    : "unità"}
                </small>
              </div>
            </div>
            <div className="counterparty">
              <span className="online-dot" />
              <strong>{quote.order.user.name}</strong>
              <span>
                {quote.order.user.status === "ingame" ? "In gioco" : "Online"} ·
                Reputazione {quote.order.user.reputation}
              </span>
            </div>
            <label className="message-label">MESSAGGIO DA COPIARE</label>
            <pre className="whisper">{quote.message}</pre>
            <div className="quote-note">
              <Info size={14} />
              {quote.demo
                ? "Nome e prezzo fittizi: questo messaggio serve solo a provare l’app."
                : "Prezzo e disponibilità saranno verificati ancora prima della copia. La quotazione scade dopo 60 secondi."}
            </div>
            <button
              className="btn primary copy-button"
              disabled={copying || clock > quote.expiresAt}
              onClick={copyQuote}
            >
              {copying ? (
                <RefreshCw size={17} className="spin" />
              ) : copied ? (
                <Check size={17} />
              ) : (
                <Copy size={17} />
              )}{" "}
              {copying
                ? "Verifica dell’ordine…"
                : clock > quote.expiresAt
                  ? "Messaggio scaduto: riapri l’ordine"
                  : copied
                    ? "Copiato · copia ancora"
                    : "Copia messaggio"}
            </button>
          </section>
        </div>
      )}
      {toast && (
        <div
          className={`toast ${toast.error ? "toast-error" : ""}`}
          role="status"
        >
          {toast.error ? <TriangleAlert size={18} /> : <Check size={18} />}
          <span>{toast.message}</span>
          <button
            className="icon-btn"
            aria-label="Chiudi notifica"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, note, accent }) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span>{label}</span>
        <div className={`kpi-icon ${accent}`}>
          <Icon size={17} />
        </div>
      </div>
      <strong className="kpi-value">{value}</strong>
      <p>
        <span className={`mini-dot ${accent}`} />
        {note}
      </p>
    </div>
  );
}
function ItemBadge({ item, large = false }) {
  const kind =
    item.tags?.includes("arcane") || item.slug.startsWith("arcane_")
      ? "arcane"
      : item.slug.includes("_prime_")
        ? "prime"
        : "mod";
  return (
    <div
      className={`item-badge ${kind} ${large ? "large" : ""}`}
      aria-hidden="true"
    >
      {kind === "arcane" ? (
        <svg viewBox="0 0 32 32">
          <path
            d="M16 3 29 16 16 29 3 16Z M16 9 23 16 16 23 9 16Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          />
        </svg>
      ) : kind === "prime" ? (
        <svg viewBox="0 0 32 32">
          <path
            d="M16 3 26 10 23 25 16 29 9 25 6 10Z M10 12l6 12 6-12M16 4v9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 32 32">
          <path
            d="m9 4 14 0 4 6-3 18H8L5 10Z M11 9h10M10 14h12M12 19h8M13 24h6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      )}
    </div>
  );
}
function Liquidity({ value }) {
  return (
    <div className="liquidity">
      <span>
        {value}
        <small>/100</small>
      </span>
      <div>
        <i style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
function Empty({ state, view, onDemo }) {
  return (
    <div className="empty-state">
      <div>
        <Telescope size={28} />
      </div>
      <h3>
        {state.error
          ? "Il radar aspetta la connessione."
          : view === "watchlist"
            ? "Crea la tua watchlist."
            : state.catalogCount && view === "deals"
              ? "Nessuna offerta con questi filtri."
              : "Il mercato prende forma qui."}
      </h3>
      <p>
        {state.error
          ? "Le API non hanno fornito dati live. Puoi esplorare l’app con una simulazione separata."
          : view === "watchlist"
            ? "Cerca un oggetto e premi la stella per tenerlo sotto osservazione."
            : view === "deals" && state.catalogCount
              ? "Il monitor continua a cercare. Puoi regolare sconto e risparmio nelle impostazioni."
              : "Avvia il monitor per caricare catalogo, ordini e prezzi."}
      </p>
      {state.error && (
        <button className="btn secondary" onClick={onDemo}>
          Esplora la demo <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}

function DetailPanel({
  detail,
  selected,
  state,
  busy,
  clock,
  onVariant,
  onRefresh,
  onWatch,
  onTrade,
  onOpen,
}) {
  const [days, setDays] = useState(30);
  const a = detail?.analysis;
  const stale = a && clock - a.updatedAt > 180000;
  const history =
    a?.history?.filter((p) => p.timestamp >= clock - days * 86400000) || [];
  const historical = history.length > 0;
  const data = historical
    ? history
    : (a?.observations || []).filter(
        (p) => p.timestamp >= clock - days * 86400000,
      );
  return (
    <aside className="detail-panel panel" aria-label="Dettaglio oggetto">
      <div className="detail-heading">
        <span>MARKET OVERVIEW</span>
        <div>
          <button
            className="icon-btn"
            disabled={!selected || busy === "detail"}
            aria-label="Aggiorna oggetto"
            title="Aggiorna ordini"
            onClick={onRefresh}
          >
            <RefreshCw size={15} className={busy === "detail" ? "spin" : ""} />
          </button>
          <button
            className={`icon-btn ${detail && state.watchlist.includes(detail.item.slug) ? "starred" : ""}`}
            disabled={!detail}
            aria-label="Segui oggetto selezionato"
            title="Aggiungi o rimuovi dalla watchlist"
            onClick={onWatch}
          >
            <Star
              size={16}
              fill={
                detail && state.watchlist.includes(detail.item.slug)
                  ? "currentColor"
                  : "none"
              }
            />
          </button>
        </div>
      </div>
      {!detail ? (
        <div className="detail-placeholder">
          <TrendingUp size={36} />
          <h3>
            {busy === "detail"
              ? "Controllo del mercato…"
              : "Uno sguardo più da vicino."}
          </h3>
          <p>
            Seleziona un oggetto per esplorare prezzi, storico e compratori
            disponibili.
          </p>
          <div className="placeholder-chart">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      ) : (
        <>
          <div className="detail-item">
            <ItemBadge item={detail.item} large />
            <div>
              <span className="item-type">
                {detail.item.tags.includes("arcane")
                  ? "ARCANE"
                  : detail.item.slug.includes("_prime_")
                    ? "PRIME COLLECTION"
                    : "MARKET ITEM"}
              </span>
              <h2>{detail.item.name}</h2>
              <button onClick={onOpen}>
                warframe.market <ExternalLink size={11} />
              </button>
            </div>
          </div>
          {detail.variants.length > 1 ? (
            <select
              className="variant-select"
              aria-label="Variante oggetto"
              value={a?.variantKey || ""}
              onChange={(e) => onVariant(e.target.value)}
            >
              {!a && <option value="">Variante non più disponibile</option>}
              {detail.variants.map((v) => (
                <option value={v.key} key={v.key}>
                  {v.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="variant-static">
              {a?.variantLabel || "Nessun ordine online"}
            </div>
          )}
          {!a ? (
            <div className="empty-detail">
              <p>
                Nessun ordine online compatibile con il mercato selezionato.
              </p>
              <button className="btn secondary" onClick={onRefresh}>
                Ricontrolla
              </button>
            </div>
          ) : (
            <>
              <div className="detail-price-row">
                <div>
                  <span className="muted-label">Miglior prezzo di vendita</span>
                  <strong>
                    {fmt(a.bestSell?.unitPrice)} <small>pl / unità</small>
                  </strong>
                </div>
                {a.discount != null && (
                  <span className="detail-discount">
                    <ArrowDownRight size={14} />
                    {fmt(a.discount)}%<small>dal riferimento</small>
                  </span>
                )}
              </div>
              <div className="detail-substats">
                <div>
                  <span>
                    {a.average == null
                      ? "Mediana altre inserzioni"
                      : "Media chiusure 7g · legacy"}
                  </span>
                  <strong>
                    {fmt(a.average ?? a.askingMedian)} <small>pl</small>
                  </strong>
                </div>
                <div>
                  <span>Volume medio 7g</span>
                  <strong>
                    {fmt(a.dailyVolume)} <small>unità/giorno</small>
                  </strong>
                </div>
              </div>
              <div className="chart-section">
                <div className="chart-heading">
                  <h3>
                    {historical
                      ? "Storico chiusure · legacy"
                      : "Prezzi osservati dall’app"}
                  </h3>
                  <div>
                    {[7, 30, 90].map((d) => (
                      <button
                        className={days === d ? "active" : ""}
                        key={d}
                        onClick={() => setDays(d)}
                      >
                        {d}g
                      </button>
                    ))}
                  </div>
                </div>
                {data.length > 1 ? (
                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={data}
                        margin={{ top: 12, right: 2, left: -21, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="priceGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#279878"
                              stopOpacity={0.2}
                            />
                            <stop
                              offset="100%"
                              stopColor="#279878"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          vertical={false}
                          stroke="var(--border)"
                          strokeDasharray="3 4"
                        />
                        <XAxis
                          dataKey="timestamp"
                          type="number"
                          scale="time"
                          domain={["dataMin", "dataMax"]}
                          tickFormatter={(n) =>
                            new Date(n).toLocaleDateString("it-IT", {
                              day: "numeric",
                              month: "short",
                            })
                          }
                          axisLine={false}
                          tickLine={false}
                          minTickGap={35}
                          tick={{ fontSize: 10, fill: "#8b959f" }}
                        />
                        <YAxis
                          yAxisId="price"
                          domain={["auto", "auto"]}
                          tick={{ fontSize: 10, fill: "#8b959f" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={fmt}
                        />
                        <YAxis
                          yAxisId="volume"
                          orientation="right"
                          hide
                          domain={[0, (max) => max * 4]}
                        />
                        <Tooltip
                          labelFormatter={(n) =>
                            new Date(n).toLocaleDateString("it-IT")
                          }
                          formatter={(v, n) => [
                            fmt(v),
                            n === "price"
                              ? historical
                                ? "Prezzo medio · pl"
                                : "Miglior inserzione · pl"
                              : "Volume dichiarato",
                          ]}
                          contentStyle={{
                            border: "1px solid var(--border)",
                            background: "var(--surface)",
                            color: "var(--ink)",
                            borderRadius: 9,
                            fontSize: 11,
                          }}
                        />
                        {historical && (
                          <Bar
                            isAnimationActive={false}
                            yAxisId="volume"
                            dataKey="volume"
                            fill="#c8ded7"
                            radius={[2, 2, 0, 0]}
                          />
                        )}
                        <Area
                          isAnimationActive={false}
                          yAxisId="price"
                          dataKey="price"
                          type="monotone"
                          stroke="#239171"
                          strokeWidth={2.3}
                          fill="url(#priceGradient)"
                        />
                        {historical && a.average && (
                          <ReferenceLine
                            yAxisId="price"
                            y={a.average}
                            stroke="#9db5ac"
                            strokeDasharray="4 4"
                          />
                        )}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="no-chart">
                    <BarChart3 size={26} />
                    <p>
                      {historical
                        ? "Storico insufficiente per il grafico."
                        : "Il grafico usa prezzi v2 raccolti su questo PC (fino a 48 ore), non vendite concluse. Apparirà dopo due osservazioni a distanza di 15 minuti."}
                    </p>
                  </div>
                )}
                <div className="chart-legend">
                  <span>
                    <i />
                    {historical
                      ? "Media chiusure dichiarate"
                      : "Miglior inserzione osservata"}
                  </span>
                  {historical && (
                    <span>
                      <i className="volume" />
                      Volume
                    </span>
                  )}
                </div>
              </div>
              <div className="reference-note">
                <Info size={13} />
                <span>
                  Riferimento: <b>{fmt(a.reference)} pl</b> ·{" "}
                  {a.referenceKind === "closed"
                    ? "storico 7g, limitato dalla mediana delle altre inserzioni"
                    : a.referenceKind === "asking"
                      ? "mediana di almeno 5 altri venditori, non vendite concluse"
                      : "dati comparabili insufficienti"}
                </span>
              </div>
              <div className="orderbook">
                <div className="orderbook-heading">
                  <h3>Ordini online</h3>
                  <span>
                    {a.sellCount} venditori · {a.buyCount} compratori
                  </span>
                </div>
                <div className="book-columns">
                  <div>
                    <label>
                      VENDITA <ArrowDownRight size={11} />
                    </label>
                    {a.sells.slice(0, 3).map((o) => (
                      <button
                        title={`Compra da ${o.user.name}`}
                        key={o.id}
                        disabled={busy === "trade"}
                        onClick={() => onTrade(a, "buy", o.id)}
                      >
                        <span>
                          <i
                            className={
                              o.user.status === "ingame" ? "ingame-dot" : ""
                            }
                          />
                          {o.user.name}
                        </span>
                        <strong>
                          {fmt(o.unitPrice)} <small>pl</small>
                        </strong>
                      </button>
                    ))}
                    {!a.sells.length && <p>Nessun venditore</p>}
                  </div>
                  <div>
                    <label>
                      ACQUISTO <ArrowUpRight size={11} />
                    </label>
                    {a.buys.slice(0, 3).map((o) => (
                      <button
                        title={`Vendi a ${o.user.name}`}
                        key={o.id}
                        disabled={busy === "trade"}
                        onClick={() => onTrade(a, "sell", o.id)}
                      >
                        <span>
                          <i
                            className={
                              o.user.status === "ingame" ? "ingame-dot" : ""
                            }
                          />
                          {o.user.name}
                        </span>
                        <strong>
                          {fmt(o.unitPrice)} <small>pl</small>
                        </strong>
                      </button>
                    ))}
                    {!a.buys.length && <p>Nessun compratore</p>}
                  </div>
                </div>
              </div>
              <div className="flash-box">
                <div>
                  <div className="flash-label">
                    <Zap size={16} />
                    <strong>Flash sell</strong>
                    <span>MANUALE</span>
                  </div>
                  <p>
                    {a.bestBuy ? (
                      <>
                        Miglior compratore: <b>{fmt(a.bestBuy.platinum)} pl</b>
                        {a.variant.perTrade > 1
                          ? ` per ${a.variant.perTrade} unità`
                          : ""}
                      </>
                    ) : (
                      "Nessun compratore online per questa variante."
                    )}
                  </p>
                </div>
                <button
                  aria-label="Flash sell"
                  disabled={!a.bestBuy || busy === "trade"}
                  onClick={() => onTrade(a, "sell")}
                >
                  <ArrowRight size={18} />
                </button>
              </div>
              <div className="detail-bottom">
                <span className={stale ? "stale-label" : ""}>
                  <i />
                  {stale ? "Da aggiornare" : "Ultimo controllo"} ·{" "}
                  {age(a.updatedAt)}
                </span>
                <span>
                  {state.mode === "demo"
                    ? "Dati simulati"
                    : "Fonte: warframe.market"}
                </span>
              </div>
            </>
          )}
        </>
      )}
    </aside>
  );
}

function BargainFilters({ settings, sort, onSort, onSave, busy }) {
  const [draft, setDraft] = useState({
    maxPrice: settings.maxPrice,
    minDiscount: settings.minDiscount,
    minValue: settings.minValue,
  });
  useEffect(
    () =>
      setDraft({
        maxPrice: settings.maxPrice,
        minDiscount: settings.minDiscount,
        minValue: settings.minValue,
      }),
    [settings.maxPrice, settings.minDiscount, settings.minValue],
  );
  return (
    <form
      className="bargain-filters"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <label>
        Budget massimo
        <input
          aria-label="Budget massimo offerte"
          type="number"
          required
          min="1"
          max="900000"
          value={draft.maxPrice}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              maxPrice: e.target.value === "" ? "" : Number(e.target.value),
            }))
          }
        />
        <small>pl / lotto</small>
      </label>
      <label>
        Sconto minimo
        <input
          aria-label="Sconto minimo offerte"
          type="number"
          required
          min="0"
          max="95"
          value={draft.minDiscount}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              minDiscount: e.target.value === "" ? "" : Number(e.target.value),
            }))
          }
        />
        <small>%</small>
      </label>
      <label>
        Valore minimo
        <input
          aria-label="Valore minimo offerte"
          type="number"
          required
          min="0"
          max="900000"
          value={draft.minValue}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              minValue: e.target.value === "" ? "" : Number(e.target.value),
            }))
          }
        />
        <small>pl di riferimento</small>
      </label>
      <button className="btn secondary" disabled={Boolean(busy)} type="submit">
        Applica
      </button>
      <label className="offer-sort">
        Ordina per
        <select
          aria-label="Ordina offerte"
          value={sort}
          onChange={(e) => onSort(e.target.value)}
        >
          <option value="discount">Sconto maggiore</option>
          <option value="price">Prezzo più basso</option>
          <option value="saving">Risparmio maggiore</option>
        </select>
      </label>
    </form>
  );
}

function SettingsPanel({ settings, onSave, busy, demo }) {
  const [draft, setDraft] = useState(settings);
  const saved = JSON.stringify(settings);
  useEffect(() => {
    setDraft(JSON.parse(saved));
  }, [saved]);
  const field = (name, value) => setDraft((d) => ({ ...d, [name]: value }));
  return (
    <form
      className="settings-panel panel"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      <fieldset className="settings-fields" disabled={Boolean(busy)}>
        <div className="settings-intro">
          <div className="settings-icon">
            <Settings size={22} />
          </div>
          <div>
            <h2>Preferenze del monitor</h2>
            <p>
              {demo
                ? "Le modifiche in demo sono temporanee."
                : "Le preferenze vengono salvate solo su questo computer."}
            </p>
          </div>
        </div>
        <div className="settings-section">
          <h3>Il tuo mercato</h3>
          <div className="settings-grid">
            <label>
              Piattaforma
              <select
                value={draft.platform}
                onChange={(e) => field("platform", e.target.value)}
              >
                <option value="pc">PC</option>
                <option value="ps4">PlayStation</option>
                <option value="xbox">Xbox</option>
                <option value="switch">Nintendo Switch</option>
                <option value="mobile">Mobile</option>
              </select>
            </label>
            <label>
              Il tuo nome in gioco <span>(facoltativo)</span>
              <input
                value={draft.ownName}
                maxLength={64}
                placeholder="Per escludere i tuoi ordini"
                onChange={(e) => field("ownName", e.target.value.trim())}
              />
            </label>
          </div>
          <Toggle
            checked={draft.crossplay}
            onChange={(v) => field("crossplay", v)}
            label="Includi gli ordini crossplay"
            note="Il riferimento storico legacy viene disattivato: si confrontano solo inserzioni compatibili."
          />
          <Toggle
            checked={draft.ingameOnly}
            onChange={(v) => field("ingameOnly", v)}
            label="Mostra solo giocatori in gioco"
            note="Esclude i profili online sul sito ma non segnalati in gioco."
          />
        </div>
        <div className="settings-section">
          <h3>Aspetto e storico</h3>
          <div className="settings-grid">
            <label>
              Tema
              <select
                aria-label="Tema"
                value={draft.theme}
                onChange={(e) => field("theme", e.target.value)}
              >
                <option value="system">Segui Windows</option>
                <option value="light">Chiaro</option>
                <option value="dark">Scuro</option>
              </select>
            </label>
          </div>
          <Toggle
            checked={draft.legacyHistory}
            onChange={(v) => field("legacyHistory", v)}
            label="Abilita storico legacy v1 (opzionale)"
            note="API deprecata: viene interrogata solo aprendo il dettaglio di un oggetto compatibile, con cache di 6 ore. Il monitor automatico usa v2. Senza storico i volumi dichiarati non sono disponibili."
          />
        </div>
        <div className="settings-section">
          <h3>Quanto cercare</h3>
          <div className="settings-grid">
            <label>
              Modalità di ricerca
              <select
                value={draft.scanMode}
                onChange={(e) => field("scanMode", e.target.value)}
              >
                <option value="focused">
                  Rapida · attività recente e watchlist
                </option>
                <option value="all">Catalogo completo · più lento</option>
              </select>
            </label>
            <label>
              Oggetti attivi per ciclo
              <input
                type="number"
                required
                min="10"
                max="300"
                step="1"
                value={draft.scanLimit}
                onChange={(e) =>
                  field(
                    "scanLimit",
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
              />
            </label>
          </div>
          <p className="setting-help">
            La ricerca rapida seleziona oggetti dagli ordini recenti e dai
            riferimenti già raccolti: 80 per ciclo come impostazione iniziale,
            più la watchlist. La soglia di 20 pl riguarda il valore di
            riferimento: puoi trovare un acquisto a meno. Il catalogo completo
            resta ricercabile manualmente.
          </p>
        </div>
        <div className="settings-section">
          <h3>Cosa cerchi in un’offerta</h3>
          <div className="settings-grid">
            {[
              ["minDiscount", "Sconto minimo", "%", 0, 95],
              ["minSaving", "Risparmio minimo per unità", "pl", 0, 900000],
              ["maxPrice", "Prezzo massimo per lotto", "pl", 1, 900000],
              [
                "minValue",
                "Valore minimo di riferimento",
                "pl / unità",
                0,
                900000,
              ],
              [
                "minVolume",
                "Volume medio minimo dichiarato",
                "unità/giorno",
                0,
                1000000,
              ],
            ].map(([key, label, unit, min, max]) => (
              <label key={key}>
                {label}
                <div className="input-with-unit">
                  <input
                    type="number"
                    required
                    min={min}
                    max={max}
                    step="any"
                    value={draft[key]}
                    onChange={(e) =>
                      field(
                        key,
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                  />
                  <span>{unit}</span>
                </div>
              </label>
            ))}
          </div>
          <p className="setting-help">
            Con volume minimo 0 sono ammesse anche opportunità basate sulla
            mediana delle inserzioni. Una soglia maggiore richiede uno storico
            comparabile. Nessuna stima garantisce una vendita.
          </p>
        </div>
        <div className="settings-section">
          <h3>Aggiornamenti</h3>
          <Toggle
            checked={draft.autoStart}
            onChange={(v) => field("autoStart", v)}
            label="Avvia il monitor all’apertura"
            note="L’app deve restare aperta per monitorare il mercato."
          />
          <Toggle
            checked={draft.notifications}
            onChange={(v) => field("notifications", v)}
            label="Notifiche desktop per le opportunità"
            note="Solo in modalità live, con un massimo di una notifica al minuto."
          />
        </div>
        <div className="settings-boundaries">
          <ShieldCheck size={20} />
          <div>
            <strong>Il gioco resta nelle tue mani.</strong>
            <p>
              L’app legge solo API pubbliche e salva una cache locale. Buy e
              Flash sell preparano messaggi copiabili: nessun accesso alla
              memoria, nessuna pressione automatica di tasti, nessun acquisto o
              annuncio automatico.
            </p>
          </div>
        </div>
        <div className="settings-footer">
          <span>
            Massimo due richieste API al secondo · Cache locale · Nessun login
            richiesto
          </span>
          <button
            className="btn primary"
            disabled={Boolean(busy)}
            type="submit"
          >
            <Check size={16} />
            Salva impostazioni
          </button>
        </div>
      </fieldset>
    </form>
  );
}
function Toggle({ checked, onChange, label, note }) {
  return (
    <label className="toggle-row">
      <div>
        <strong>{label}</strong>
        <small>{note}</small>
      </div>
      <input
        aria-label={label}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="toggle-track" />
    </label>
  );
}

createRoot(document.getElementById("root")).render(<App />);
