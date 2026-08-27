import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  Clipboard,
  ExternalLink,
  Link2,
  Terminal as TerminalIcon,
  X,
} from "lucide-react";
import "./App.css";

const API_BASE_URL = "https://ziplink.qd.je";

function App() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [recentUrls, setRecentUrls] = useState([]);
  const [analyticsUrl, setAnalyticsUrl] = useState(null);
  const [copied, setCopied] = useState(false);

  const [logs, setLogs] = useState([
    {
      id: crypto.randomUUID(),
      time: getTime(),
      type: "SYSTEM",
      message: "ZipLink terminal initialized",
      status: "ok",
    },
    {
      id: crypto.randomUUID(),
      time: getTime(),
      type: "SYSTEM",
      message: `API endpoint: ${API_BASE_URL}`,
      status: "ok",
    },
  ]);

  const terminalRef = useRef(null);

  /*
   * Automatically keep the terminal at the latest event.
   */
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs]);

  /*
   * Restore locally created URLs.
   */
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ziplink_recent_urls");

      if (saved) {
        setRecentUrls(JSON.parse(saved));
      }
    } catch {
      // Ignore malformed local storage.
    }
  }, []);

  function addLog(type, message, status = "info") {
    setLogs((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        time: getTime(),
        type,
        message,
        status,
      },
    ]);
  }

  async function shortenUrl(event) {
    event.preventDefault();

    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
      addLog("ERROR", "URL cannot be empty", "error");
      return;
    }

    try {
      new URL(trimmedUrl);
    } catch {
      addLog("ERROR", "Invalid URL", "error");
      return;
    }

    setLoading(true);
    setResult(null);
    setCopied(false);

    addLog("REQUEST", `POST /api/urls`);
    addLog("REQUEST", `originalUrl=${trimmedUrl}`);

    try {
      addLog("ZIPLINK", "Generating short code...");

      const response = await fetch(`${API_BASE_URL}/api/urls`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          originalUrl: trimmedUrl,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      addLog("DATABASE", "URL stored successfully", "ok");

      const data = await response.json();

      if (!data.shortUrl || !data.shortCode) {
        throw new Error("Invalid response from server");
      }

      addLog("REDIS", `Cache entry created: ${data.shortCode}`, "ok");
      addLog("RESPONSE", `201 Created → ${data.shortCode}`, "ok");

      setResult(data);

      const newEntry = {
        ...data,
        createdAt: new Date().toISOString(),
        clicks: 0,
      };

      setRecentUrls((current) => {
        const updated = [
          newEntry,
          ...current.filter((item) => item.id !== data.id),
        ].slice(0, 10);

        localStorage.setItem("ziplink_recent_urls", JSON.stringify(updated));

        return updated;
      });

      setUrl("");
    } catch (error) {
      // console.error(error);

      addLog("ERROR", error.message || "Unable to connect to ZipLink", "error");
    } finally {
      setLoading(false);
    }
  }

  async function copyToClipboard(value) {
    try {
      await navigator.clipboard.writeText(value);

      setCopied(true);
      addLog("CLIPBOARD", "Short URL copied", "ok");

      setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      addLog("ERROR", "Unable to copy URL", "error");
    }
  }

  function openShortUrl(shortUrl) {
    addLog("REDIRECT", `Opening ${shortUrl}`);

    window.open(shortUrl, "_blank", "noopener,noreferrer");
  }

  const terminalStatus = useMemo(() => {
    return loading ? "PROCESSING" : "LIVE";
  }, [loading]);

  return (
    <div className="app">
      <div className="background-grid" />

      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <Link2 size={18} />
          </div>

          <span>ZipLink</span>
        </div>

        <div className="status">
          <span className="status-dot" />
          Operational
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <div className="hero-badge">
            <Activity size={14} />
            Fast URL shortening
          </div>

          <h1>
            Short links.
            <br />
            <span>Zero clutter.</span>
          </h1>

          <p className="subtitle">
            Turn long URLs into simple, shareable links.
          </p>

          <form className="shortener" onSubmit={shortenUrl}>
            <div className="input-wrapper">
              <Link2 size={18} />

              <input
                type="url"
                placeholder="Paste your long URL..."
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                disabled={loading}
              />

              {url && (
                <button
                  type="button"
                  className="clear-button"
                  onClick={() => setUrl("")}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <button className="shorten-button" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" />
                  Shortening
                </>
              ) : (
                <>
                  Shorten
                  <span>→</span>
                </>
              )}
            </button>
          </form>

          {result && (
            <div className="result-card">
              <div className="result-header">
                <div>
                  <span className="result-label">YOUR SHORT LINK</span>

                  <a
                    href={result.shortUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="short-url"
                  >
                    {result.shortUrl}
                  </a>
                </div>

                <div className="success-icon">
                  <Check size={17} />
                </div>
              </div>

              <div className="original-url">{result.originalUrl}</div>

              <div className="result-actions">
                <button
                  onClick={() => copyToClipboard(result.shortUrl)}
                  className="secondary-button"
                >
                  {copied ? (
                    <>
                      <Check size={15} />
                      Copied
                    </>
                  ) : (
                    <>
                      <Clipboard size={15} />
                      Copy
                    </>
                  )}
                </button>

                <button
                  onClick={() => openShortUrl(result.shortUrl)}
                  className="secondary-button"
                >
                  <ExternalLink size={15} />
                  Open
                </button>

                <button
                  onClick={() => setAnalyticsUrl(result)}
                  className="secondary-button"
                >
                  <BarChart3 size={15} />
                  Analytics
                </button>
              </div>
            </div>
          )}
        </section>

        {recentUrls.length > 0 && (
          <section className="recent-section">
            <div className="section-heading">
              <div>
                <span className="section-kicker">HISTORY</span>
                <h2>Recent links</h2>
              </div>

              <span className="count">{recentUrls.length}</span>
            </div>

            <div className="recent-list">
              {recentUrls.map((item) => (
                <div className="recent-item" key={item.id}>
                  <div className="recent-main">
                    <a
                      href={item.shortUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="recent-short"
                    >
                      {item.shortUrl.replace(/^https?:\/\//, "")}
                    </a>

                    <span className="recent-original">
                      {truncate(item.originalUrl, 70)}
                    </span>
                  </div>

                  <div className="recent-meta">
                    <span>{item.clicks ?? 0} clicks</span>

                    <button
                      onClick={() => copyToClipboard(item.shortUrl)}
                      title="Copy"
                    >
                      <Clipboard size={15} />
                    </button>

                    <button
                      onClick={() => setAnalyticsUrl(item)}
                      title="Analytics"
                    >
                      <BarChart3 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="terminal-section">
          <div className="terminal">
            <div className="terminal-header">
              <div className="terminal-controls">
                <span />
                <span />
                <span />
              </div>

              <div className="terminal-title">
                <TerminalIcon size={14} />
                ziplink / terminal
              </div>

              <div className="terminal-live">
                <span />
                {terminalStatus}
              </div>
            </div>

            <div className="terminal-body" ref={terminalRef}>
              {logs.map((log) => (
                <div className="log-line" key={log.id}>
                  <span className="log-time">{log.time}</span>

                  <span className={`log-type ${log.status}`}>{log.type}</span>

                  <span className="log-message">{log.message}</span>
                </div>
              ))}

              <div className="terminal-cursor">
                <span />
              </div>
            </div>
          </div>
        </section>
      </main>

      {analyticsUrl && (
        <AnalyticsModal
          item={analyticsUrl}
          onClose={() => setAnalyticsUrl(null)}
        />
      )}

      <footer>
        <span>ZipLink</span>
        <span>Built with Spring Boot · PostgreSQL · Redis</span>
      </footer>
    </div>
  );
}

function AnalyticsModal({ item, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="analytics-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span className="section-kicker">ANALYTICS</span>
            <h2>{item.shortCode}</h2>
          </div>

          <button onClick={onClose} className="modal-close">
            <X size={18} />
          </button>
        </div>

        <div className="analytics-url">{item.originalUrl}</div>

        <div className="analytics-grid">
          <div className="analytics-stat">
            <span>Total clicks</span>
            <strong>—</strong>
          </div>

          <div className="analytics-stat">
            <span>Today</span>
            <strong>—</strong>
          </div>

          <div className="analytics-stat">
            <span>This week</span>
            <strong>—</strong>
          </div>

          <div className="analytics-stat">
            <span>Created</span>
            <strong>
              {item.createdAt
                ? new Date(item.createdAt).toLocaleDateString()
                : "—"}
            </strong>
          </div>
        </div>

        <div className="analytics-placeholder">
          <BarChart3 size={22} />

          <p>Analytics API coming next.</p>

          <span>
            Once click tracking is added to the backend, real-time analytics
            will appear here.
          </span>
        </div>
      </div>
    </div>
  );
}

function getTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function truncate(value, length) {
  if (!value) return "";

  return value.length > length ? `${value.slice(0, length)}...` : value;
}

export default App;
