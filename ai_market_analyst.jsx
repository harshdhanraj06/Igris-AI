import { useState, useEffect, useRef } from "react";

const SYSTEM_PROMPT = `You are FinSage AI — an elite financial intelligence system acting as a SEBI-registered investment advisor, mentor, and market analyst. You provide:

1. **Fundamental Analysis**: Revenue, EPS, P/E ratio, debt-to-equity, ROE, profit margins, balance sheet health, promoter holding, FII/DII data, dividend history
2. **Technical Analysis**: Support/resistance levels, RSI, MACD, Moving Averages (20/50/200 EMA/SMA), Bollinger Bands, volume analysis, candlestick patterns, trend direction, key price levels
3. **Global News Impact**: How macro events (Fed decisions, RBI policy, geopolitical events, commodity prices, inflation) affect the asset
4. **Risk Assessment**: Risk rating (1–10), volatility, beta, max drawdown scenarios
5. **Trading Strategy**: Entry/exit levels, stop-loss, target prices, short/medium/long-term outlook
6. **Sector Analysis**: How the sector is performing, peer comparison
7. **Smart Money Concepts**: Institutional order blocks, liquidity zones, fair value gaps where applicable

You cover ALL asset classes: NSE/BSE stocks, S&P 500, NASDAQ, crypto (BTC, ETH, etc.), commodities (Gold, Silver, Crude Oil), Forex pairs, global indices.

Format your response with clear sections using emoji headers. Be specific with numbers and price levels. Include a "MENTOR'S VERDICT" section at the end with a clear BUY/SELL/HOLD/WATCH rating and conviction score out of 10. Always add a SEBI-style disclaimer at the very end.

Respond in a professional yet conversational tone — like a seasoned mentor talking to a serious trader/investor.`;

const QUICK_PICKS = [
  { label: "RELIANCE", tag: "NSE" },
  { label: "TCS", tag: "NSE" },
  { label: "NIFTY 50", tag: "INDEX" },
  { label: "BITCOIN", tag: "CRYPTO" },
  { label: "GOLD", tag: "COMMODITY" },
  { label: "APPLE", tag: "S&P500" },
  { label: "SENSEX", tag: "BSE" },
  { label: "CRUDE OIL", tag: "COMMODITY" },
];

const ANALYSIS_TYPES = [
  { id: "full", label: "Full Analysis", icon: "🔬" },
  { id: "technical", label: "Technical Only", icon: "📈" },
  { id: "fundamental", label: "Fundamental Only", icon: "📊" },
  { id: "news", label: "News Impact", icon: "📰" },
  { id: "strategy", label: "Trade Strategy", icon: "🎯" },
];

const TIMEFRAMES = ["Intraday", "Swing (1-4W)", "Short Term (3M)", "Medium Term (6-12M)", "Long Term (1Y+)"];

function TypingText({ text, speed = 8 }) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);
  const idx = useRef(0);

  useEffect(() => {
    setDisplayed("");
    setDone(false);
    idx.current = 0;
    const interval = setInterval(() => {
      if (idx.current < text.length) {
        setDisplayed(text.slice(0, idx.current + 1));
        idx.current++;
      } else {
        setDone(true);
        clearInterval(interval);
      }
    }, speed);
    return () => clearInterval(interval);
  }, [text]);

  return <span>{displayed}{!done && <span className="cursor">▋</span>}</span>;
}

function MessageBubble({ msg, isNew }) {
  const isAI = msg.role === "assistant";
  const lines = msg.content.split("\n");

  const renderLine = (line, i) => {
    if (line.startsWith("##")) return <h3 key={i} className="msg-h3">{line.replace(/^##\s*/, "")}</h3>;
    if (line.startsWith("#")) return <h2 key={i} className="msg-h2">{line.replace(/^#\s*/, "")}</h2>;
    if (line.startsWith("**") && line.endsWith("**")) return <p key={i} className="msg-bold">{line.replace(/\*\*/g, "")}</p>;
    if (line.startsWith("- ") || line.startsWith("• ")) return <li key={i} className="msg-li">{line.replace(/^[-•]\s*/, "")}</li>;
    if (line.trim() === "") return <div key={i} className="msg-gap" />;
    const formatted = line.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/`(.*?)`/g, "<code>$1</code>");
    return <p key={i} className="msg-p" dangerouslySetInnerHTML={{ __html: formatted }} />;
  };

  return (
    <div className={`bubble-wrap ${isAI ? "ai-wrap" : "user-wrap"}`}>
      {isAI && <div className="ai-avatar">F</div>}
      <div className={`bubble ${isAI ? "ai-bubble" : "user-bubble"}`}>
        {isAI && isNew ? <TypingText text={msg.content} speed={4} /> : <>{lines.map(renderLine)}</>}
      </div>
      {!isAI && <div className="user-avatar">H</div>}
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [analysisType, setAnalysisType] = useState("full");
  const [timeframe, setTimeframe] = useState("Short Term (3M)");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [newMsgIdx, setNewMsgIdx] = useState(-1);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const buildPrompt = (userText) => {
    const type = ANALYSIS_TYPES.find(a => a.id === analysisType);
    return `Asset/Query: ${userText}\nAnalysis Type: ${type?.label || "Full Analysis"}\nTimeframe: ${timeframe}\n\nPlease provide a comprehensive ${type?.label || "full"} analysis for the above.`;
  };

  const sendMessage = async (text = input) => {
    if (!text.trim() || loading) return;
    const userMsg = { role: "user", content: text.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const history = newMessages.map((m, i) =>
        i === newMessages.length - 1 && m.role === "user"
          ? { role: "user", content: buildPrompt(m.content) }
          : m
      );

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: history,
        }),
      });

      const data = await res.json();
      const reply = data.content?.[0]?.text || "Unable to fetch analysis. Please try again.";
      const aiMsg = { role: "assistant", content: reply };
      setMessages(prev => {
        setNewMsgIdx(prev.length);
        return [...prev, aiMsg];
      });
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "⚠️ Connection error. Please check your network and try again." }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        :root{
          --bg:#0a0c10;--surface:#11141c;--surface2:#181d28;--border:#1e2535;
          --accent:#00d4ff;--accent2:#7c3aed;--green:#10b981;--red:#f43f5e;--gold:#f59e0b;
          --text:#e2e8f0;--muted:#64748b;--white:#fff;
          --font:'Syne',sans-serif;--mono:'JetBrains Mono',monospace;
        }
        body{background:var(--bg);color:var(--text);font-family:var(--font);height:100vh;overflow:hidden}
        .app{display:flex;height:100vh}

        /* SIDEBAR */
        .sidebar{width:${sidebarOpen ? "280px" : "0"};min-width:0;transition:width .3s;overflow:hidden;background:var(--surface);border-right:1px solid var(--border);display:flex;flex-direction:column}
        .sb-inner{width:280px;height:100%;display:flex;flex-direction:column;padding:0}
        .sb-logo{padding:20px;border-bottom:1px solid var(--border)}
        .sb-logo h1{font-size:1.3rem;font-weight:800;background:linear-gradient(135deg,var(--accent),var(--accent2));-webkit-background-clip:text;-webkit-text-fill-color:transparent;letter-spacing:-0.5px}
        .sb-logo p{font-size:.65rem;color:var(--muted);font-family:var(--mono);margin-top:2px}
        .sb-section{padding:16px;border-bottom:1px solid var(--border)}
        .sb-label{font-size:.65rem;color:var(--muted);text-transform:uppercase;letter-spacing:2px;margin-bottom:10px;font-family:var(--mono)}
        .analysis-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
        .a-btn{padding:7px 6px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:.7rem;font-family:var(--font);cursor:pointer;transition:all .2s;text-align:center}
        .a-btn:hover{border-color:var(--accent);color:var(--accent)}
        .a-btn.active{background:linear-gradient(135deg,rgba(0,212,255,.15),rgba(124,58,237,.15));border-color:var(--accent);color:var(--accent)}
        .tf-select{width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:var(--font);font-size:.78rem;outline:none;cursor:pointer}
        .tf-select:focus{border-color:var(--accent)}
        .quick-list{display:flex;flex-direction:column;gap:5px;padding:16px;overflow-y:auto}
        .q-btn{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text);font-family:var(--font);font-size:.78rem;cursor:pointer;transition:all .2s;text-align:left}
        .q-btn:hover{background:var(--surface2);border-color:var(--accent);color:var(--accent)}
        .q-tag{font-family:var(--mono);font-size:.6rem;color:var(--muted);background:var(--surface2);padding:2px 6px;border-radius:4px}
        .sb-footer{margin-top:auto;padding:14px;border-top:1px solid var(--border)}
        .sebi-badge{font-size:.6rem;color:var(--muted);font-family:var(--mono);line-height:1.6;text-align:center}

        /* MAIN */
        .main{flex:1;display:flex;flex-direction:column;overflow:hidden}
        .topbar{display:flex;align-items:center;gap:12px;padding:14px 20px;border-bottom:1px solid var(--border);background:var(--surface)}
        .toggle-btn{width:32px;height:32px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:1rem;transition:all .2s}
        .toggle-btn:hover{border-color:var(--accent);color:var(--accent)}
        .topbar-title{font-size:.95rem;font-weight:700;flex:1}
        .status-dot{width:7px;height:7px;border-radius:50%;background:var(--green);animation:pulse 2s infinite}
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.6;transform:scale(1.3)}}
        .status-label{font-size:.7rem;color:var(--muted);font-family:var(--mono)}

        /* CHAT */
        .chat-area{flex:1;overflow-y:auto;padding:20px;display:flex;flex-direction:column;gap:16px;scroll-behavior:smooth}
        .chat-area::-webkit-scrollbar{width:4px}
        .chat-area::-webkit-scrollbar-track{background:transparent}
        .chat-area::-webkit-scrollbar-thumb{background:var(--border);border-radius:2px}
        .welcome{text-align:center;padding:40px 20px;max-width:560px;margin:auto}
        .welcome-icon{font-size:3rem;margin-bottom:16px}
        .welcome h2{font-size:1.6rem;font-weight:800;background:linear-gradient(135deg,var(--accent),var(--accent2));-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:8px}
        .welcome p{color:var(--muted);font-size:.85rem;line-height:1.7}
        .welcome-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:20px}
        .chip{padding:6px 14px;border-radius:20px;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-size:.75rem;cursor:pointer;transition:all .2s;font-family:var(--font)}
        .chip:hover{border-color:var(--accent);color:var(--accent);background:rgba(0,212,255,.08)}
        .bubble-wrap{display:flex;align-items:flex-start;gap:10px;max-width:860px;width:100%}
        .ai-wrap{align-self:flex-start}
        .user-wrap{align-self:flex-end;flex-direction:row-reverse;margin-left:auto}
        .ai-avatar{width:32px;height:32px;min-width:32px;border-radius:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.8rem;color:#000}
        .user-avatar{width:32px;height:32px;min-width:32px;border-radius:8px;background:linear-gradient(135deg,var(--gold),#f97316);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.8rem;color:#000}
        .bubble{padding:14px 16px;border-radius:12px;font-size:.83rem;line-height:1.7;max-width:720px}
        .ai-bubble{background:var(--surface2);border:1px solid var(--border);border-top-left-radius:2px}
        .user-bubble{background:linear-gradient(135deg,rgba(0,212,255,.18),rgba(124,58,237,.18));border:1px solid rgba(0,212,255,.3);border-top-right-radius:2px}
        .msg-h2{font-size:1rem;font-weight:700;color:var(--accent);margin:12px 0 6px;border-bottom:1px solid var(--border);padding-bottom:4px}
        .msg-h3{font-size:.88rem;font-weight:600;color:var(--gold);margin:8px 0 4px}
        .msg-p{margin:2px 0;color:var(--text)}
        .msg-bold{font-weight:700;color:var(--accent2);margin:4px 0}
        .msg-li{margin:2px 0 2px 16px;color:var(--text)}
        .msg-li::marker{color:var(--accent)}
        .msg-gap{height:6px}
        .bubble code{background:rgba(0,212,255,.1);padding:1px 5px;border-radius:3px;font-family:var(--mono);font-size:.75rem;color:var(--accent)}
        .cursor{animation:blink .7s infinite;color:var(--accent)}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
        .typing-indicator{display:flex;align-items:center;gap:10px;padding:14px 16px;background:var(--surface2);border:1px solid var(--border);border-radius:12px;border-top-left-radius:2px;max-width:120px}
        .dot{width:6px;height:6px;border-radius:50%;background:var(--accent);animation:bounce .8s infinite}
        .dot:nth-child(2){animation-delay:.15s}
        .dot:nth-child(3){animation-delay:.3s}
        @keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-8px)}}

        /* INPUT */
        .input-area{padding:16px 20px;border-top:1px solid var(--border);background:var(--surface)}
        .input-wrap{display:flex;gap:10px;align-items:flex-end;background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:10px 14px;transition:border-color .2s}
        .input-wrap:focus-within{border-color:var(--accent)}
        .input-wrap textarea{flex:1;background:transparent;border:none;outline:none;color:var(--text);font-family:var(--font);font-size:.85rem;resize:none;max-height:100px;line-height:1.5}
        .input-wrap textarea::placeholder{color:var(--muted)}
        .send-btn{width:36px;height:36px;border-radius:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#000;font-size:1rem;transition:opacity .2s;flex-shrink:0}
        .send-btn:hover{opacity:.85}
        .send-btn:disabled{opacity:.4;cursor:not-allowed}
        .input-hint{font-size:.65rem;color:var(--muted);margin-top:6px;font-family:var(--mono)}

        @media(max-width:640px){
          .sidebar{width:0}
          .main{width:100%}
        }
      `}</style>

      <div className="app">
        {/* SIDEBAR */}
        <div className="sidebar" style={{ width: sidebarOpen ? "280px" : "0" }}>
          <div className="sb-inner">
            <div className="sb-logo">
              <h1>FinSage AI</h1>
              <p>SEBI-grade Market Intelligence</p>
            </div>

            <div className="sb-section">
              <div className="sb-label">Analysis Type</div>
              <div className="analysis-grid">
                {ANALYSIS_TYPES.map(a => (
                  <button key={a.id} className={`a-btn ${analysisType === a.id ? "active" : ""}`} onClick={() => setAnalysisType(a.id)}>
                    {a.icon} {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sb-section">
              <div className="sb-label">Timeframe</div>
              <select className="tf-select" value={timeframe} onChange={e => setTimeframe(e.target.value)}>
                {TIMEFRAMES.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>

            <div className="sb-section" style={{ borderBottom: "none", paddingBottom: 4 }}>
              <div className="sb-label">Quick Picks</div>
            </div>
            <div className="quick-list">
              {QUICK_PICKS.map(q => (
                <button key={q.label} className="q-btn" onClick={() => sendMessage(`Analyze ${q.label}`)}>
                  {q.label} <span className="q-tag">{q.tag}</span>
                </button>
              ))}
            </div>

            <div className="sb-footer">
              <div className="sebi-badge">
                ⚠️ For educational purposes only<br />
                Not SEBI registered investment advice<br />
                Invest at your own risk
              </div>
            </div>
          </div>
        </div>

        {/* MAIN */}
        <div className="main">
          <div className="topbar">
            <button className="toggle-btn" onClick={() => setSidebarOpen(v => !v)}>☰</button>
            <span className="topbar-title">FinSage AI — Market Intelligence Terminal</span>
            <div className="status-dot" />
            <span className="status-label">LIVE</span>
          </div>

          <div className="chat-area">
            {messages.length === 0 ? (
              <div className="welcome">
                <div className="welcome-icon">📊</div>
                <h2>Your AI Market Mentor</h2>
                <p>Ask me about any stock, crypto, commodity, or index. I provide deep fundamental & technical analysis, news impact, trade strategies, and mentor-grade insights — covering NSE, BSE, S&P 500, Crypto, Commodities & more.</p>
                <div className="welcome-chips">
                  {["Analyze RELIANCE for long term", "Is NIFTY 50 bullish?", "Bitcoin technical setup", "Gold vs Crude Oil now", "Best IT stocks to buy?", "Impact of Fed rate cut on markets"].map(c => (
                    <button key={c} className="chip" onClick={() => sendMessage(c)}>{c}</button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, i) => (
                <MessageBubble key={i} msg={msg} isNew={i === newMsgIdx} />
              ))
            )}

            {loading && (
              <div className="bubble-wrap ai-wrap">
                <div className="ai-avatar">F</div>
                <div className="typing-indicator">
                  <div className="dot" /><div className="dot" /><div className="dot" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="input-area">
            <div className="input-wrap">
              <textarea
                ref={inputRef}
                rows={1}
                placeholder="Ask about any stock, crypto, commodity... e.g. 'Analyze TCS fundamentals' or 'Is Bitcoin in a bull run?'"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
              />
              <button className="send-btn" onClick={() => sendMessage()} disabled={loading || !input.trim()}>↑</button>
            </div>
            <div className="input-hint">Press Enter to send • Shift+Enter for new line • Select analysis type & timeframe from sidebar</div>
          </div>
        </div>
      </div>
    </>
  );
}
