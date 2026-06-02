import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter,
} from "recharts";

// ─── CONFIG ─────────────────────────────────────────────────────────────────
const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";
const DEMO_MODE = !process.env.REACT_APP_API_URL;  // use sample data when no backend

// ─── DESIGN TOKENS ──────────────────────────────────────────────────────────
const T = {
  bg0: "#06070a", bg1: "#0c0e14", bg2: "#11141d", bg3: "#161a25",
  border: "#1c2133", borderHi: "#28304a", borderFocus: "#f59e0b44",
  amber: "#f59e0b", amberDim: "#78490a", amberGlow: "#f59e0b22",
  blue: "#3b82f6", green: "#10b981", red: "#ef4444",
  purple: "#8b5cf6", cyan: "#06b6d4", pink: "#ec4899",
  text: "#e2e8f0", textMid: "#8892a4", textDim: "#3d4a60", textFaint: "#1e2535",
  mono: "'IBM Plex Mono', monospace",
  sans: "'Syne', sans-serif",
};
const PALETTE = [T.amber, T.blue, T.green, T.purple, T.cyan, T.pink, "#f97316", "#a3e635"];

// ─── INLINE STYLES (no CSS-in-JS dep) ───────────────────────────────────────
const S = {
  // Layout
  root:    { display:"flex", flexDirection:"column", minHeight:"100vh", background:T.bg0, color:T.text, fontFamily:T.sans },
  row:     { display:"flex", alignItems:"center" },
  col:     { display:"flex", flexDirection:"column" },
  center:  { display:"flex", alignItems:"center", justifyContent:"center" },
  flex1:   { flex:1, minWidth:0 },
  gap4:    { gap:4 }, gap8: { gap:8 }, gap12: { gap:12 }, gap16: { gap:16 }, gap24: { gap:24 },

  // Typography
  mono:    { fontFamily:T.mono },
  label:   { fontSize:9, letterSpacing:"2px", textTransform:"uppercase", color:T.textDim, fontWeight:600 },
  muted:   { fontSize:11, color:T.textMid },
  amber:   { color:T.amber },
  dimText: { color:T.textDim },

  // Surfaces
  card:    { background:T.bg2, border:`1px solid ${T.border}`, borderRadius:10, padding:18 },
  cardHi:  { background:T.bg2, border:`1px solid ${T.borderHi}`, borderRadius:10, padding:18 },
  panel:   { background:T.bg1, borderRight:`1px solid ${T.border}`, padding:"20px 16px" },
  panelR:  { background:T.bg1, borderLeft:`1px solid ${T.border}`,  padding:"20px 16px" },

  // Buttons
  btnPrimary: {
    padding:"9px 20px", borderRadius:6, border:"none", cursor:"pointer",
    background:T.amber, color:T.bg0, fontFamily:T.sans, fontSize:13, fontWeight:700,
    letterSpacing:"0.5px", transition:"opacity 0.2s",
  },
  btnGhost: {
    padding:"7px 14px", borderRadius:5, border:`1px solid ${T.border}`, cursor:"pointer",
    background:"transparent", color:T.textMid, fontFamily:T.sans, fontSize:12, transition:"all 0.15s",
  },
  btnIcon: {
    width:28, height:28, borderRadius:5, border:`1px solid ${T.border}`, cursor:"pointer",
    background:"transparent", color:T.textDim, fontSize:13,
    display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.15s",
    fontFamily:T.sans, flexShrink:0,
  },
  input: {
    flex:1, background:"none", border:"none", outline:"none",
    fontFamily:T.sans, fontSize:15, color:T.text,
  },
};

// ─── SAMPLE DATA (demo mode) ─────────────────────────────────────────────────
const DEMO_DIMS     = ["region", "category", "channel"];
const DEMO_MEASURES = ["revenue", "units", "margin"];
const DEMO_SCHEMA = {
  dims: [
    { col:"region",   cardinality:4, values:["North","South","East","West"] },
    { col:"category", cardinality:4, values:["Electronics","Apparel","Home","Food"] },
    { col:"channel",  cardinality:3, values:["Online","Store","Partner"] },
  ],
  measures: [{ col:"revenue" }, { col:"units" }, { col:"margin" }],
  time_col: "date",
};

function makeDemoCard(q) {
  const templates = [
    { insight_type:"breakdown", measure:"revenue", dimension:"region",   grain:"month", chart_type:"bar",
      chart_data:[{label:"North",value:234000},{label:"East",value:211000},{label:"South",value:198000},{label:"West",value:167000}],
      kpi:810000, delta:0.08, summary:"North leads with ₹234K (29% of total). West is the lowest at ₹167K." },
    { insight_type:"trend", measure:"revenue", dimension:null, grain:"month", chart_type:"area",
      chart_data:[
        {period:"2024-01",value:720000},{period:"2024-02",value:743000},{period:"2024-03",value:788000},
        {period:"2024-04",value:812000},{period:"2024-05",value:795000},{period:"2024-06",value:834000},
        {period:"2024-07",value:856000},{period:"2024-08",value:891000},{period:"2024-09",value:867000},
        {period:"2024-10",value:902000},{period:"2024-11",value:943000},{period:"2024-12",value:978000},
      ],
      kpi:978000, delta:0.12, summary:"Revenue grew 35.8% over the period. Latest: ₹978K." },
    { insight_type:"breakdown", measure:"revenue", dimension:"category", grain:"month", chart_type:"pie",
      chart_data:[{label:"Electronics",value:380000},{label:"Home",value:210000},{label:"Apparel",value:165000},{label:"Food",value:55000}],
      kpi:810000, delta:0.05, summary:"Electronics leads with ₹380K (47% of total). Food is the lowest at ₹55K." },
    { insight_type:"topk", measure:"units", dimension:"region", grain:"quarter", chart_type:"bar",
      chart_data:[{label:"North",value:4200},{label:"East",value:3800},{label:"South",value:3300},{label:"West",value:2900}],
      kpi:4200, delta:0.15, summary:"#1 is North at 4,200 units (up 15.0% vs prior quarter)." },
  ];
  const i = Math.abs(q.split("").reduce((a,c)=>a+c.charCodeAt(0),0)) % templates.length;
  const t = templates[i];
  return { id: Math.random().toString(36).slice(2,8), title: q, ...t };
}

// ─── API CLIENT ──────────────────────────────────────────────────────────────
const api = {
  async upload(file) {
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch(`${API_BASE}/upload`, { method:"POST", body:fd });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async query(text) {
    const r = await fetch(`${API_BASE}/query`, {
      method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ text }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async suggest() {
    const r = await fetch(`${API_BASE}/suggest`);
    return r.json();
  },
  async schema() {
    const r = await fetch(`${API_BASE}/schema`);
    return r.json();
  },
  async saveDash(payload) {
    const r = await fetch(`${API_BASE}/dashboard`, {
      method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify(payload),
    });
    return r.json();
  },
};

// ─── VOICE ENGINE ────────────────────────────────────────────────────────────
function useVoice({ onTranscript, onError }) {
  const recogRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim]     = useState("");

  const start = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { onError?.("Voice not supported. Use Chrome or Edge."); return; }
    const r = new SR();
    r.continuous = false;
    r.interimResults = true;
    r.lang = navigator.language || "en-US";
    let finalTranscript = "";
    r.onresult = (e) => {
      let fin = "", intr = "";
      for (const result of e.results) {
        if (result.isFinal) fin += result[0].transcript;
        else intr += result[0].transcript;
      }
      setInterim(intr);
      if (fin) {
        finalTranscript = fin.trim();
        setInterim("");
        onTranscript(finalTranscript);
      }
    };
    r.onerror  = (e) => { setListening(false); onError?.(e.error); };
    // onend: only submit if onresult didn't already fire (mobile guard)
    r.onend    = () => {
      setListening(false);
      setInterim("");
      // If onresult never fired a final result, nothing to do — don't double-submit
    };
    r.start();
    recogRef.current = r;
    setListening(true);
  }, [onTranscript, onError]);

  const stop = useCallback(() => {
    recogRef.current?.stop();
    setListening(false);
  }, []);

  const speak = useCallback((text) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.slice(0, 300));
    u.rate = 1.1;
    window.speechSynthesis.speak(u);
  }, []);

  return { listening, interim, start, stop, speak };
}

// ─── CHART TOOLTIP ───────────────────────────────────────────────────────────
function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const v = payload[0]?.value;
  const fmt = typeof v === "number" && v > 500 ? `₹${(v/1000).toFixed(1)}K` : v?.toLocaleString?.() ?? v;
  return (
    <div style={{ background:T.bg3, border:`1px solid ${T.border}`, borderRadius:6, padding:"8px 12px", fontSize:11, fontFamily:T.mono, color:T.textMid }}>
      <div style={{ color:T.textDim, marginBottom:2 }}>{label}</div>
      <div style={{ color:payload[0]?.color || T.amber }}>{fmt}</div>
    </div>
  );
}

// ─── DELTA BADGE ─────────────────────────────────────────────────────────────
function Delta({ value }) {
  if (value == null) return null;
  const up  = value > 0;
  const pct = (Math.abs(value) * 100).toFixed(1);
  return (
    <span style={{
      fontFamily: T.mono, fontSize:11, padding:"2px 8px", borderRadius:3, marginLeft:8,
      background: up ? `${T.green}22` : `${T.red}22`,
      color:      up ? T.green : T.red,
    }}>
      {up ? "▲" : "▼"} {pct}%
    </span>
  );
}

function fmtKpi(v) {
  if (v == null) return "—";
  if (Math.abs(v) >= 1e6) return `${(v/1e6).toFixed(1)}M`;
  if (Math.abs(v) >= 1e3) return `${(v/1e3).toFixed(1)}K`;
  return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

// ─── INSIGHT CARD ────────────────────────────────────────────────────────────
function InsightCard({ card, pinned, onPin, onSpeak }) {
  const isPinned = pinned.some(p => p.id === card.id);
  const mColor   = { revenue: T.amber, units: T.blue, margin: T.green }[card.measure] || T.amber;
  const chartH   = 110;

  const chart = useMemo(() => {
    const data = card.chart_data || [];
    if (!data.length) return null;

    if (card.chart_type === "area") {
      return (
        <AreaChart data={data}>
          <defs>
            <linearGradient id={`g${card.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={mColor} stopOpacity={0.3} />
              <stop offset="100%" stopColor={mColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="period" tick={{ fontSize:8, fill:T.textDim }} axisLine={false} tickLine={false}
            tickFormatter={v => v?.slice?.(-5) ?? v} interval="preserveStartEnd" />
          <YAxis hide />
          <Tooltip content={<ChartTip />} />
          <Area type="monotone" dataKey="value" stroke={mColor} strokeWidth={1.5}
            fill={`url(#g${card.id})`} dot={false} />
        </AreaChart>
      );
    }
    if (card.chart_type === "pie") {
      return (
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" outerRadius={50} innerRadius={28}
            dataKey="value" nameKey="label" paddingAngle={2}>
            {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
          </Pie>
          <Tooltip content={<ChartTip />} />
        </PieChart>
      );
    }
    // bar OR cross (cross data is pre-shaped as {label, value} in backend)
    return (
      <BarChart data={data} barCategoryGap="30%">
        <XAxis dataKey="label" tick={{ fontSize:8, fill:T.textDim }} axisLine={false} tickLine={false}
          tickFormatter={v => v && v.length > 12 ? v.slice(0, 10) + "…" : v} />
        <YAxis hide />
        <Tooltip content={<ChartTip />} />
        <Bar dataKey="value" radius={[3,3,0,0]}>
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.85} />)}
        </Bar>
      </BarChart>
    );
  }, [card, mColor]);

  return (
    <div style={{
      ...S.card,
      borderColor: isPinned ? `${T.amber}50` : T.border,
      transition: "border-color 0.2s",
      display:"flex", flexDirection:"column", gap:12,
    }}>
      {/* Header */}
      <div style={{ ...S.row, justifyContent:"space-between", gap:8 }}>
        <div style={{ ...S.flex1 }}>
          <div style={{ fontSize:13, fontWeight:600, lineHeight:1.4, color:T.text }}>{card.title}</div>
          <div style={{ fontSize:9, color:T.textDim, marginTop:3, letterSpacing:"0.5px" }}>
            {card.grain?.toUpperCase()} · {card.dimension || "TOTAL"} · {card.measure?.toUpperCase()}
          </div>
        </div>
        <div style={{ ...S.row, gap:4 }}>
          <button style={{ ...S.btnIcon, ...(isPinned ? {background:T.amber, color:T.bg0, borderColor:T.amber} : {}) }}
            onClick={() => onPin(card)} title={isPinned ? "Unpin" : "Pin to dashboard"}>
            {isPinned ? "◉" : "◎"}
          </button>
          <button style={S.btnIcon} onClick={() => onSpeak(card.summary)} title="Read aloud">
            🔊
          </button>
        </div>
      </div>

      {/* KPI */}
      {card.kpi != null && (
        <div style={{ ...S.row, alignItems:"baseline", gap:2 }}>
          <span style={{ fontFamily:T.mono, fontSize:26, fontWeight:500, color:T.text }}>
            {fmtKpi(card.kpi)}
          </span>
          <Delta value={card.delta} />
        </div>
      )}

      {/* Chart */}
      {chart && (
        <div style={{ height:chartH, margin:"0 -4px" }}>
          <ResponsiveContainer width="100%" height="100%">
            {chart}
          </ResponsiveContainer>
        </div>
      )}

      {/* Summary */}
      {card.summary && (
        <div style={{ fontSize:11, color:T.textMid, lineHeight:1.65, paddingTop:10, borderTop:`1px solid ${T.border}` }}>
          {card.summary}
        </div>
      )}
    </div>
  );
}

// ─── DASHBOARD PANEL ─────────────────────────────────────────────────────────
const LAYOUTS = [
  { id:"grid",     icon:"⊞", label:"Grid" },
  { id:"featured", icon:"◫", label:"Featured" },
  { id:"list",     icon:"≡", label:"List" },
  { id:"split",    icon:"◧", label:"Split" },
];

function DashboardPanel({ pinned, onUnpin, schema }) {
  const [name, setName]     = useState("My Dashboard");
  const [layout, setLayout] = useState("grid");
  const [saved, setSaved]   = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  const handleSave = async () => {
    try {
      const res = await api.saveDash({ name, layout, cards: pinned });
      setShareUrl(`${window.location.origin}/dashboard/${res.id}`);
      setSaved(true);
    } catch {
      // Demo mode: generate fake share URL
      const id = Math.random().toString(36).slice(2,10);
      setShareUrl(`${window.location.origin}/dashboard/${id}`);
      setSaved(true);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
  };

  return (
    <aside style={{ width:240, flexShrink:0, ...S.panelR, overflowY:"auto", display:"flex", flexDirection:"column", gap:16 }}>
      <div style={S.label}>Dashboard · {pinned.length} pinned</div>

      {/* Dashboard name */}
      <input
        value={name}
        onChange={e => { setName(e.target.value); setSaved(false); }}
        style={{
          background:T.bg3, border:`1px solid ${T.border}`, borderRadius:5,
          padding:"7px 10px", color:T.text, fontFamily:T.sans, fontSize:12, outline:"none",
        }}
        placeholder="Dashboard name…"
      />

      {/* Pinned cards mini list */}
      {pinned.length === 0 ? (
        <div style={{ fontSize:11, color:T.textFaint, textAlign:"center", padding:"20px 0", lineHeight:1.7 }}>
          Pin insight cards<br/>using ◎ to build<br/>your dashboard
        </div>
      ) : (
        <div style={{ ...S.col, gap:6 }}>
          {pinned.map(p => (
            <div key={p.id} style={{ background:T.bg3, border:`1px solid ${T.border}`, borderRadius:6, padding:10 }}>
              <div style={{ ...S.row, justifyContent:"space-between", gap:4 }}>
                <div style={{ fontSize:11, color:T.textMid, fontWeight:500, flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                  {p.title}
                </div>
                <button style={{ ...S.btnIcon, width:20, height:20, fontSize:10 }} onClick={() => onUnpin(p.id)}>✕</button>
              </div>
              <div style={{ fontFamily:T.mono, fontSize:13, color:T.amber, marginTop:4 }}>
                {fmtKpi(p.kpi)}
                <Delta value={p.delta} />
              </div>
              <div style={{ marginTop:4, display:"flex", flexWrap:"wrap", gap:3 }}>
                {[p.grain, p.dimension, p.measure].filter(Boolean).map(t => (
                  <span key={t} style={{ fontSize:9, background:T.bg2, border:`1px solid ${T.border}`, borderRadius:3, padding:"1px 5px", color:T.textDim }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Layout picker */}
      {pinned.length > 0 && (
        <>
          <div style={S.label}>Layout</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:5 }}>
            {LAYOUTS.map(l => (
              <button key={l.id}
                style={{
                  ...S.btnGhost, padding:"8px 4px", textAlign:"center",
                  fontSize:11,
                  ...(layout === l.id ? { borderColor:`${T.amber}70`, color:T.amber, background:T.amberGlow } : {}),
                }}
                onClick={() => setLayout(l.id)}>
                {l.icon} {l.label}
              </button>
            ))}
          </div>

          {/* Publish */}
          {saved && shareUrl ? (
            <div style={{ background:`${T.green}15`, border:`1px solid ${T.green}40`, borderRadius:6, padding:10 }}>
              <div style={{ fontSize:10, color:T.green, marginBottom:5 }}>Dashboard published ✓</div>
              <div style={{ fontSize:10, color:T.textMid, wordBreak:"break-all", marginBottom:6 }}>{shareUrl}</div>
              <button style={{ ...S.btnGhost, fontSize:10, padding:"4px 8px" }} onClick={handleCopy}>Copy link</button>
            </div>
          ) : (
            <button style={{ ...S.btnPrimary, width:"100%", textAlign:"center" }} onClick={handleSave}>
              ↗ Publish Dashboard
            </button>
          )}

          {/* Actions */}
          <div style={S.label}>Actions</div>
          {["🔔 Set Alert", "💬 Discuss", "📅 Schedule Report", "📤 Export PDF"].map(a => (
            <div key={a} style={{ padding:"7px 6px", fontSize:11, color:T.textMid, cursor:"pointer", borderRadius:4,
              transition:"background 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.background = T.bg3}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              {a}
            </div>
          ))}
        </>
      )}
    </aside>
  );
}

// ─── UPLOAD SCREEN ────────────────────────────────────────────────────────────
function UploadScreen({ onUploaded, onDemoMode }) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const fileRef = useRef(null);

  const handleFile = async (file) => {
    setLoading(true);
    setError("");
    try {
      const result = await api.upload(file);
      onUploaded(result);
    } catch (e) {
      setError(`Upload failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div style={{ ...S.center, flexDirection:"column", height:"100vh", gap:32,
      background:`radial-gradient(ellipse at 50% 40%, #0e1220 0%, ${T.bg0} 70%)` }}>

      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:40, fontWeight:800, letterSpacing:"-2px",
          background:"linear-gradient(135deg, #f59e0b, #06b6d4)",
          WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
          axilattice
        </div>
        <div style={{ fontSize:11, letterSpacing:"4px", textTransform:"uppercase", color:T.textDim, marginTop:6 }}>
          pre-computed insight engine
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
        style={{
          width:360, padding:40, borderRadius:12, cursor:"pointer", textAlign:"center",
          border:`2px dashed ${dragging ? T.amber : T.border}`,
          background: dragging ? T.amberGlow : T.bg2,
          transition:"all 0.2s",
        }}>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.parquet" style={{ display:"none" }}
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        {loading ? (
          <>
            <div style={{ width:28, height:28, border:`2px solid ${T.border}`, borderTopColor:T.amber,
              borderRadius:"50%", animation:"spin 0.8s linear infinite", margin:"0 auto 12px" }} />
            <div style={{ color:T.textMid, fontSize:13 }}>Profiling data & building cube…</div>
          </>
        ) : (
          <>
            <div style={{ fontSize:32, marginBottom:10 }}>⬡</div>
            <div style={{ color:T.text, fontSize:14, fontWeight:600 }}>Drop your data here</div>
            <div style={{ color:T.textDim, fontSize:11, marginTop:8 }}>CSV · Excel · Parquet</div>
          </>
        )}
      </div>

      {error && (
        <div style={{ background:`${T.red}15`, border:`1px solid ${T.red}40`, borderRadius:6,
          padding:"10px 16px", fontSize:12, color:T.red, maxWidth:360 }}>
          {error}
        </div>
      )}

      {/* Demo mode */}
      <button style={{ ...S.btnGhost, fontSize:12 }} onClick={onDemoMode}>
        or explore with sample data →
      </button>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@300;400;500&display=swap');
        @keyframes spin { to { transform:rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes mic-ring { 0%,100%{box-shadow:0 0 0 4px ${T.amber}22} 50%{box-shadow:0 0 0 12px ${T.amber}08} }
        * { box-sizing:border-box; margin:0; padding:0; }
        ::-webkit-scrollbar { width:4px; } ::-webkit-scrollbar-track { background:${T.bg1}; }
        ::-webkit-scrollbar-thumb { background:${T.border}; border-radius:2px; }
        body { background:${T.bg0}; }
      `}</style>
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState("upload"); // upload | building | app
  const [schema, setSchema] = useState(null);
  const [cubeStats, setCubeStats] = useState(null);
  const [suggestions, setSuggestions] = useState([]);

  const [query, setQuery]   = useState("");
  const [cards, setCards]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [pinned, setPinned] = useState([]);

  const inputRef    = useRef(null);
  const pollRef     = useRef(null);

  // ── Voice ────────────────────────────────────────────────────────────────
  const { listening, interim, start: startVoice, stop: stopVoice, speak } = useVoice({
    onTranscript: (t) => { setQuery(t); handleAsk(t); },
    onError: (e) => console.warn("Voice error:", e),
  });

  // ── Upload / demo ────────────────────────────────────────────────────────
  const handleUploaded = useCallback((result) => {
    setSchema(result.schema);
    setScreen("building");
    // Poll for cube ready
    pollRef.current = setInterval(async () => {
      try {
        const s = await api.schema();
        if (s.build_status === "ready") {
          clearInterval(pollRef.current);
          setCubeStats(s.cube_stats);
          const sg = await api.suggest();
          setSuggestions(sg.suggestions || []);
          setScreen("app");
        } else if (s.build_status === "error") {
          clearInterval(pollRef.current);
          setScreen("app");
        }
      } catch (e) {}
    }, 1000);
  }, []);

  const handleDemoMode = useCallback(() => {
    setSchema(DEMO_SCHEMA);
    setCubeStats({ cube_cells: 2840, dims: 3, measures: 3, build_seconds: 0.4 });
    setSuggestions([
      "Revenue by region this month",
      "Monthly revenue trend",
      "Top 5 categories by revenue",
      "Channel breakdown this quarter",
      "Total revenue this year",
    ]);
    setScreen("app");
  }, []);

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  // ── Query ────────────────────────────────────────────────────────────────
  const handleAsk = useCallback(async (text) => {
    const q = (text || query).trim();
    if (!q) return;
    setLoading(true);
    setQuery("");
    try {
      let card;
      if (DEMO_MODE || screen !== "app") {
        // Demo: use mock data
        card = makeDemoCard(q);
      } else {
        card = await api.query(q);
      }
      setCards(prev => [card, ...prev]);
      // Auto-speak summary
      if (card.summary) speak(card.summary);
    } catch (e) {
      console.error("Query error:", e);
    } finally {
      setLoading(false);
    }
  }, [query, screen, speak]);

  const handlePin   = useCallback((card) => {
    setPinned(prev => prev.some(p => p.id === card.id)
      ? prev.filter(p => p.id !== card.id)
      : [...prev, card]);
  }, []);
  const handleUnpin = useCallback((id) => setPinned(prev => prev.filter(p => p.id !== id)), []);

  // ── Screens ──────────────────────────────────────────────────────────────
  if (screen === "upload") {
    return <UploadScreen onUploaded={handleUploaded} onDemoMode={handleDemoMode} />;
  }

  if (screen === "building") {
    return (
      <div style={{ ...S.center, flexDirection:"column", height:"100vh", gap:28,
        background:`radial-gradient(ellipse at 50% 40%, #0e1220 0%, ${T.bg0} 70%)` }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Syne:wght@800&family=IBM+Plex+Mono:wght@400&display=swap'); @keyframes spin{to{transform:rotate(360deg)}} *{box-sizing:border-box;margin:0;padding:0}`}</style>
        <div style={{ fontSize:36, fontWeight:800, letterSpacing:"-1.5px",
          background:"linear-gradient(135deg, #f59e0b, #06b6d4)",
          WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
          axilattice
        </div>
        <div style={{ width:36, height:36, border:`2px solid ${T.border}`, borderTopColor:T.amber,
          borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
        <div style={{ textAlign:"center" }}>
          <div style={{ color:T.text, fontSize:14, fontWeight:600, marginBottom:8 }}>Building pre-computed cube…</div>
          <div style={{ color:T.textDim, fontSize:11 }}>
            {schema ? `${schema.dims?.length || 0} dims · ${schema.measures?.length || 0} measures · 5 time grains` : ""}
          </div>
        </div>
        {schema && (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, width:320 }}>
            {[
              { v: schema.dims?.length || 0, l: "Dimensions" },
              { v: schema.measures?.length || 0, l: "Measures" },
              { v: "5", l: "Time Grains" },
            ].map(({ v, l }) => (
              <div key={l} style={{ background:T.bg2, border:`1px solid ${T.border}`, borderRadius:6,
                padding:12, textAlign:"center" }}>
                <div style={{ fontFamily:T.mono, fontSize:22, color:T.amber }}>{v}</div>
                <div style={{ fontSize:9, color:T.textDim, marginTop:2, letterSpacing:"1px", textTransform:"uppercase" }}>{l}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── Main app ─────────────────────────────────────────────────────────────
  const dims     = schema?.dims     || [];
  const measures = schema?.measures || [];

  return (
    <div style={S.root}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@300;400;500&display=swap'); @keyframes spin{to{transform:rotate(360deg)}} @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}} @keyframes mic-ring{0%,100%{box-shadow:0 0 0 4px ${T.amber}22}50%{box-shadow:0 0 0 12px ${T.amber}08}} *{box-sizing:border-box;margin:0;padding:0} ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-track{background:${T.bg1}} ::-webkit-scrollbar-thumb{background:${T.border};border-radius:2px}`}</style>

      {/* HEADER */}
      <header style={{ ...S.row, justifyContent:"space-between", padding:"12px 24px",
        borderBottom:`1px solid ${T.border}`, background:T.bg1, position:"sticky", top:0, zIndex:100 }}>
        <div style={{ ...S.row, gap:12 }}>
          <div style={{ fontSize:18, fontWeight:800, letterSpacing:"-1px" }}>
            axilattice <span style={{ color:T.amber }}>·</span> engine
          </div>
          <span style={{ fontFamily:T.mono, fontSize:9, color:T.amber, background:`${T.amberDim}20`,
            border:`1px solid ${T.amberDim}60`, borderRadius:3, padding:"2px 7px", letterSpacing:"1px" }}>
            L99
          </span>
        </div>
        <div style={{ ...S.row, gap:20 }}>
          {[
            { v: cubeStats?.cube_cells?.toLocaleString() || "—", l:"Cube Cells" },
            { v: dims.length, l:"Dimensions" },
            { v: measures.length, l:"Measures" },
          ].map(({ v, l }) => (
            <div key={l} style={{ textAlign:"right" }}>
              <div style={{ fontFamily:T.mono, fontSize:12, color:T.amber }}>{v}</div>
              <div style={{ fontSize:9, color:T.textDim, letterSpacing:"1px", textTransform:"uppercase" }}>{l}</div>
            </div>
          ))}
          <button style={{ ...S.btnGhost, fontSize:11 }} onClick={() => { setScreen("upload"); setCards([]); setPinned([]); }}>
            ↩ New Data
          </button>
        </div>
      </header>

      {/* QUERY BAR */}
      <div style={{ padding:"18px 24px 0" }}>
        <div style={{
          ...S.row, gap:10, background:T.bg2, border:`1px solid ${listening ? T.amber : T.borderHi}`,
          borderRadius:10, padding:"10px 14px",
          boxShadow: listening ? `0 0 0 4px ${T.amber}12` : "none",
          animation: listening ? "mic-ring 1.5s infinite" : "none",
          transition:"border-color 0.2s, box-shadow 0.2s",
        }}>
          <span style={{ fontSize:16, color:T.textDim }}>⌕</span>
          <input
            ref={inputRef}
            style={S.input}
            value={listening && interim ? interim : query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleAsk()}
            placeholder={listening ? "Listening…" : "Ask anything — voice or text   (e.g. revenue by region this quarter)"}
          />
          {/* Mic button */}
          <button
            onClick={listening ? stopVoice : startVoice}
            style={{
              width:36, height:36, borderRadius:"50%", border:"none", cursor:"pointer",
              background: listening ? T.amber : T.bg3,
              color:      listening ? T.bg0   : T.textMid,
              fontSize:16, display:"flex", alignItems:"center", justifyContent:"center",
              transition:"all 0.2s", flexShrink:0,
              animation: listening ? "pulse 1s infinite" : "none",
            }}>
            🎙
          </button>
          <button
            style={{ ...S.btnPrimary, opacity: loading || !query.trim() ? 0.4 : 1, flexShrink:0 }}
            onClick={() => handleAsk()}
            disabled={loading || !query.trim()}>
            Ask →
          </button>
        </div>

        {/* Suggestion chips */}
        <div style={{ ...S.row, flexWrap:"wrap", gap:7, marginTop:10 }}>
          {suggestions.map(s => (
            <span key={s} onClick={() => handleAsk(s)} style={{
              fontSize:11, color:T.textMid, background:T.bg2, border:`1px solid ${T.border}`,
              borderRadius:20, padding:"4px 12px", cursor:"pointer", whiteSpace:"nowrap",
              transition:"all 0.15s",
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor=`${T.amber}60`; e.currentTarget.style.color=T.amber; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor=T.border; e.currentTarget.style.color=T.textMid; }}>
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* BODY */}
      <div style={{ ...S.row, flex:1, alignItems:"flex-start", minHeight:0 }}>

        {/* SIDEBAR */}
        <aside style={{ width:200, flexShrink:0, ...S.panel, overflowY:"auto", height:"100%" }}>
          <div style={{ ...S.col, gap:20 }}>
            <div>
              <div style={{ ...S.label, marginBottom:10 }}>Dimensions</div>
              {dims.map(d => (
                <div key={d.col}
                  onClick={() => handleAsk(`${measures[0]?.col || "revenue"} by ${d.col} this month`)}
                  style={{ ...S.row, gap:8, padding:"7px 8px", borderRadius:5, cursor:"pointer",
                    marginBottom:2, transition:"background 0.15s" }}
                  onMouseEnter={e => e.currentTarget.style.background = T.bg3}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                  <span style={{ fontSize:13, color:T.textDim }}>◈</span>
                  <span style={{ fontSize:12, color:T.textMid, fontWeight:500 }}>{d.col}</span>
                  <span style={{ fontSize:10, color:T.textDim, marginLeft:"auto" }}>{d.cardinality}</span>
                </div>
              ))}
            </div>
            <div>
              <div style={{ ...S.label, marginBottom:10 }}>Measures</div>
              {measures.map((m, i) => (
                <div key={m.col}
                  onClick={() => handleAsk(`${m.col} trend last year`)}
                  style={{ ...S.row, justifyContent:"space-between", padding:"6px 8px",
                    borderRadius:5, cursor:"pointer", marginBottom:2, transition:"background 0.15s" }}
                  onMouseEnter={e => e.currentTarget.style.background = T.bg3}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                  <span style={{ fontSize:12, color:T.textMid }}>{m.col}</span>
                  <span style={{ width:8, height:8, borderRadius:"50%", background:PALETTE[i], display:"inline-block" }} />
                </div>
              ))}
            </div>
            <div>
              <div style={{ ...S.label, marginBottom:10 }}>Time Grains</div>
              {["day","week","month","quarter","year"].map(g => (
                <div key={g}
                  onClick={() => handleAsk(`${measures[0]?.col || "revenue"} trend by ${g}`)}
                  style={{ ...S.row, padding:"6px 8px", borderRadius:5, cursor:"pointer",
                    marginBottom:2, transition:"background 0.15s", fontSize:12, color:T.textMid,
                    textTransform:"capitalize" }}
                  onMouseEnter={e => e.currentTarget.style.background = T.bg3}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                  {g}
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* MAIN CANVAS */}
        <main style={{ ...S.flex1, padding:"20px 24px", overflowY:"auto" }}>
          {/* Section header */}
          <div style={{ ...S.row, justifyContent:"space-between", marginBottom:16 }}>
            <span style={S.label}>Insights — {cards.length} generated</span>
            {cards.length > 0 && (
              <span style={{ fontSize:11, color:T.textDim, cursor:"pointer" }} onClick={() => setCards([])}>
                Clear all
              </span>
            )}
          </div>

          {/* Loading card */}
          {loading && (
            <div style={{ ...S.card, ...S.row, gap:14, marginBottom:16 }}>
              <div style={{ width:22, height:22, border:`2px solid ${T.border}`, borderTopColor:T.amber,
                borderRadius:"50%", animation:"spin 0.8s linear infinite", flexShrink:0 }} />
              <div>
                <div style={{ fontSize:13, color:T.text }}>Resolving from cube…</div>
                <div style={{ fontSize:11, color:T.textDim, marginTop:3 }}>Parsing intent · Cube lookup · Assembling insight</div>
              </div>
            </div>
          )}

          {/* Empty state */}
          {cards.length === 0 && !loading && (
            <div style={{ ...S.center, flexDirection:"column", height:300, gap:16, color:T.textDim }}>
              <div style={{ fontSize:44, opacity:0.25 }}>◈</div>
              <div style={{ fontSize:13, textAlign:"center", lineHeight:1.7 }}>
                Ask any question — voice or text<br />
                Every answer is a cube lookup. Near-zero latency.<br />
                <span style={{ color:T.amber }}>Click a suggestion or tap a dimension to start.</span>
              </div>
            </div>
          )}

          {/* Cards grid */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(300px, 1fr))", gap:16 }}>
            {cards.map(card => (
              <InsightCard
                key={card.id}
                card={card}
                pinned={pinned}
                onPin={handlePin}
                onSpeak={speak}
              />
            ))}
          </div>
        </main>

        {/* DASHBOARD PANEL */}
        <DashboardPanel pinned={pinned} onUnpin={handleUnpin} schema={schema} />
      </div>
    </div>
  );
}
