const REPO = "squidKid-deluxe/HONEST-feeds-live";
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/`;
const API_BASE = `https://api.github.com/repos/${REPO}`;
const STALE_SECONDS = 7200;

// Same gateway/token set as render_price_logs.py dex_table()
const CURRENCIES = [
  "GDEX.BTC",
  "XBTSX.BTC",
  "GDEX.USDT",
  "XBTSX.USDT",
  "IOB.XRP",
  "BTWTY.EOS",
];

// Same exchange whitelist as render_price_logs.py cex_table()
const EXCHANGES = {
  "ADA:BTC": ["whitebit", "bitrue", "coinbase", "kucoin", "xt", "mexc", "kraken", "poloniex", "gate"],
  "ADA:USD": ["coinbase", "kraken", "whitebit"],
  "ADA:USDT": ["xt", "okx", "poloniex", "bitrue", "gate", "mexc", "whitebit", "kucoin", "kraken", "coinbase"],
  "ALGO:BTC": ["whitebit", "kraken", "coinbase", "kucoin"],
  "ALGO:USD": ["coinbase", "kraken"],
  "ALGO:USDT": ["whitebit", "okx", "bitrue", "kraken", "kucoin", "gate", "mexc", "xt"],
  "ATOM:BTC": ["kraken", "whitebit", "kucoin", "mexc", "coinbase", "gate"],
  "ATOM:USD": ["coinbase", "kraken"],
  "ATOM:USDT": ["poloniex", "whitebit", "okx", "kucoin", "mexc", "bitrue", "gate", "xt", "kraken", "coinbase"],
  "BTC:USD": ["coinbase", "kraken", "whitebit", "gate"],
  "BTC:USDT": ["bitrue", "gate", "okx", "kucoin", "xt", "poloniex", "whitebit", "mexc", "kraken", "coinbase"],
  "BTS:USDT": ["mexc", "gate", "poloniex"],
  "DOT:BTC": ["whitebit", "mexc", "coinbase", "kucoin", "kraken", "poloniex", "gate"],
  "DOT:USD": ["coinbase", "kraken"],
  "DOT:USDT": ["kucoin", "okx", "gate", "xt", "poloniex", "mexc", "whitebit", "bitrue", "kraken", "coinbase"],
  "EOS:BTC": ["mexc", "kucoin"],
  "EOS:USDT": ["kucoin", "mexc"],
  "ETH:BTC": ["whitebit", "okx", "coinbase", "bitrue", "kucoin", "kraken", "xt", "gate", "mexc", "poloniex"],
  "ETH:USD": ["coinbase", "kraken", "whitebit", "gate"],
  "ETH:USDT": ["gate", "okx", "mexc", "xt", "kucoin", "poloniex", "whitebit", "bitrue", "kraken", "coinbase"],
  "FIL:BTC": ["whitebit", "xt", "kraken", "gate"],
  "FIL:USD": ["coinbase", "kraken"],
  "FIL:USDT": ["okx", "whitebit", "poloniex", "xt", "mexc", "kucoin", "gate", "bitrue"],
  "LTC:BTC": ["bitrue", "kucoin", "whitebit", "mexc", "kraken", "xt", "coinbase", "gate", "poloniex"],
  "LTC:USD": ["coinbase", "kraken", "whitebit"],
  "LTC:USDT": ["kucoin", "xt", "gate", "poloniex", "okx", "mexc", "whitebit", "bitrue", "kraken"],
  "SOL:BTC": ["whitebit", "okx", "kraken", "coinbase", "xt", "mexc", "poloniex"],
  "SOL:USD": ["coinbase", "kraken", "whitebit"],
  "SOL:USDT": ["gate", "xt", "mexc", "okx", "whitebit", "kucoin", "poloniex", "bitrue", "kraken", "coinbase"],
  "XLM:BTC": ["whitebit", "kucoin", "coinbase", "kraken", "mexc", "gate", "poloniex"],
  "XLM:USD": ["coinbase", "kraken"],
  "XLM:USDT": ["bitrue", "kucoin", "okx", "whitebit", "xt", "poloniex", "gate", "mexc", "coinbase"],
  "XMR:BTC": ["kucoin", "kraken", "poloniex"],
  "XMR:USD": ["kraken"],
  "XMR:USDT": ["kucoin", "poloniex", "kraken", "whitebit", "mexc", "xt", "bitrue"],
  "XRP:BTC": ["whitebit", "xt", "kraken", "bitrue", "kucoin", "mexc", "gate", "poloniex"],
  "XRP:USD": ["coinbase", "kraken", "whitebit"],
  "XRP:USDT": ["kucoin", "bitrue", "gate", "okx", "xt", "poloniex", "whitebit", "mexc", "kraken", "coinbase"],
};

const publisherRadios = document.getElementById("publisher-radios");
const commitBtn = document.getElementById("commit-btn");
const commitList = document.getElementById("commit-list");
const refreshBtn = document.getElementById("refresh");
const statusEl = document.getElementById("status");
const outputEl = document.getElementById("output");

let publishers = []; // [{name, path}]
let currentPublisher = null;
let currentSha = null;

refreshBtn.addEventListener("click", loadPublishers);
commitBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  commitList.classList.toggle("hidden");
});
// Close the commit list when clicking outside
document.addEventListener("click", (e) => {
  if (!commitList.contains(e.target) && !commitBtn.contains(e.target)) {
    commitList.classList.add("hidden");
  }
});

function setStatus(message, kind) {
  statusEl.textContent = message;
  statusEl.className = "status " + (kind || "");
  statusEl.classList.remove("hidden");
}

function clearStatus() {
  statusEl.classList.add("hidden");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : text;
  return div.innerHTML;
}

// sigfig matching utilities.sigfig(number, n)
function sigfig(number, n) {
  if (number == null || number === -1) return null;
  if (number === 0) return 0;
  const d = n - Math.floor(Math.log10(Math.abs(number))) - 1;
  const factor = Math.pow(10, d);
  return Math.round(number * factor) / factor;
}

function fmtNum(n) {
  if (n === null || n === undefined) return "—";
  if (typeof n === "number") return Number.isFinite(n) ? n.toString() : "—";
  return String(n);
}

function ageBadge(unix) {
  const now = Math.floor(Date.now() / 1000);
  const age = now - unix;
  const span = document.createElement("span");
  if (age > STALE_SECONDS) {
    span.className = "stale";
    span.textContent = `STALE: ${Math.round(age / 60)} minutes old (limit ${STALE_SECONDS / 60}m).`;
  } else {
    span.className = "fresh";
    span.textContent = `Published ${Math.round(age / 60)} minutes ago.`;
  }
  return span;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return await res.json();
}

async function loadPublishers() {
  clearStatus();
  outputEl.innerHTML = "";
  commitBtn.textContent = "Select a publisher first";
  commitBtn.disabled = true;
  commitList.innerHTML = "";
  commitList.classList.add("hidden");
  currentPublisher = null;
  currentSha = null;

  refreshBtn.disabled = true;
  refreshBtn.textContent = "Loading…";
  publisherRadios.innerHTML = "<span>Loading publishers…</span>";
  publisherRadios.disabled = true;

  try {
    const contents = await fetchJson(`${API_BASE}/contents/?ref=main`);
    publishers = contents
      .filter((f) => f.type === "file" && f.name.endsWith(".json"))
      .map((f) => ({ name: f.name.replace(/\.json$/, ""), path: f.path }))
      .sort((a, b) => a.name.localeCompare(b.name));

    publisherRadios.innerHTML = "";
    const radioGroup = document.getElementById("publisher-radios");
    radioGroup.innerHTML = "";
    for (const p of publishers) {
      const id = "publisher-" + p.name.replace(/[^a-z0-9]/gi, "-");
      const wrap = document.createElement("label");
      wrap.className = "radio-label";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "publisher";
      input.value = p.name;
      input.id = id;
      if (publishers.indexOf(p) === 0) input.checked = true;
      const span = document.createElement("span");
      span.textContent = p.name;
      wrap.appendChild(input);
      wrap.appendChild(span);
      radioGroup.appendChild(wrap);
    }
    // select the first publisher by default and load its snapshots
    const firstInput = radioGroup.querySelector('input[type="radio"]');
    if (firstInput) {
      firstInput.checked = true;
      currentPublisher = firstInput.value;
      onPublisherChange();
    }
    radioGroup.addEventListener("change", onPublisherChange);
    setStatus(`Found ${publishers.length} publisher${publishers.length !== 1 ? "s" : ""}.`, "ok");
  } catch (error) {
    publisherRadios.innerHTML = "<span style='color:#f66'>Failed to load publishers</span>";
    setStatus(`Failed to load publishers: ${escapeHtml(error.message)}`, "err");
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = "Refresh publisher list";
  }
}

async function onPublisherChange() {
  const checked = document.querySelector('input[name="publisher"]:checked');
  const name = checked ? checked.value : "";
  if (!name) {
    commitBtn.textContent = "Select a publisher first";
    commitBtn.disabled = true;
    commitList.innerHTML = "";
    commitList.classList.add("hidden");
    currentPublisher = null;
    currentSha = null;
    outputEl.innerHTML = "";
    clearStatus();
    return;
  }

  currentPublisher = name;
  clearStatus();
  outputEl.innerHTML = "";
  commitBtn.disabled = true;
  commitBtn.textContent = "Loading snapshots…";
  commitList.innerHTML = "";
  commitList.classList.add("hidden");

  try {
    const commits = await fetchJson(`${API_BASE}/commits?path=${encodeURIComponent(name)}.json`);
    commitBtn.disabled = false;
    // Auto-load the latest snapshot
    if (commits && commits.length) {
      commitBtn.textContent = `${new Date(commits[0].commit.author.date).toLocaleString()}  (${commits[0].sha.slice(0, 7)})`;
      currentSha = commits[0].sha;
      await loadSnapshotAt(currentSha);
    } else {
      commitBtn.textContent = "No snapshots";
    }
    // Build the commit list
    commitList.innerHTML = "";
    if (commits && commits.length) {
      for (const c of commits) {
        const date = new Date(c.commit.author.date).toLocaleString();
        const item = document.createElement("button");
        item.type = "button";
        item.className = "commit-item";
        item.dataset.sha = c.sha;
        item.textContent = `${date}  (${c.sha.slice(0, 7)})`;
        if (c.sha === currentSha) item.classList.add("selected");
        item.addEventListener("click", () => {
          currentSha = c.sha;
          commitBtn.textContent = `${date}  (${c.sha.slice(0, 7)})`;
          commitList.classList.add("hidden");
          // update selected highlight
          [...commitList.querySelectorAll(".commit-item")].forEach((el) =>
            el.classList.toggle("selected", el.dataset.sha === c.sha)
          );
          loadSnapshotAt(c.sha);
        });
        commitList.appendChild(item);
      }
    } else {
      const empty = document.createElement("div");
      empty.className = "commit-item";
      empty.textContent = "No snapshots";
      empty.style.color = "#666";
      empty.style.cursor = "default";
      commitList.appendChild(empty);
    }
  } catch (error) {
    commitBtn.textContent = "Failed to load snapshots";
    setStatus(`Failed to load snapshots: ${escapeHtml(error.message)}`, "err");
  }
}

async function loadSnapshotAt(sha) {
  currentSha = sha || null;
  if (!currentPublisher) return;

  clearStatus();
  outputEl.innerHTML = "";

  const url = sha
    ? `${RAW_BASE}${sha}/${encodeURIComponent(currentPublisher)}.json`
    : `${RAW_BASE}${encodeURIComponent(currentPublisher)}.json`;

  try {
    const snapshot = await fetchJson(url);
    renderPublisher(snapshot);
  } catch (error) {
    outputEl.innerHTML = `<p class="missing">Failed to load snapshot: ${escapeHtml(error.message)}</p>`;
    setStatus(`Snapshot load failed: ${escapeHtml(error.message)}`, "err");
  }
}

function renderPublisher(snapshot) {
  const account = snapshot && snapshot.account ? snapshot.account : currentPublisher;
  const version = snapshot && snapshot.version ? snapshot.version : null;
  const prices = snapshot && snapshot.prices ? snapshot.prices : {};
  const time = prices.time || {};
  const feed = prices.feed || {};
  const inverse = prices.inverse || {};
  const cex = prices.cex || {};
  const dex = prices.dex || {};
  const forex = prices.forex || {};

  const card = document.createElement("article");
  card.className = "publisher-card";

  const head = document.createElement("header");
  const h2 = document.createElement("h2");
  h2.textContent = escapeHtml(account);
  head.appendChild(h2);

  const meta = document.createElement("p");
  meta.className = "meta";
  const parts = [];
  if (time && time.unix != null) {
    meta.appendChild(ageBadge(Number(time.unix)));
    meta.appendChild(document.createTextNode("  "));
  }
  if (time.local) parts.push("local: " + escapeHtml(time.local));
  if (time.utc) parts.push("utc: " + escapeHtml(time.utc));
  if (time.updates != null) parts.push("updates: " + time.updates);
  if (time.runtime != null) parts.push("runtime: " + time.runtime + "s");
  if (version && version !== "unknown") parts.push("version: " + escapeHtml(version));
  if (parts.length) {
    const span = document.createElement("span");
    span.textContent = parts.join("  |  ");
    meta.appendChild(span);
  }
  head.appendChild(meta);
  card.appendChild(head);

  // FINAL FEED (first, most important)
  const finalFeedEl = renderFinalFeedTable(feed);

  // Use pre-computed tables when the snapshot carries them; fall back to
  // legacy derivation for old snapshots that predate the change.
  const useThin = !!prices.bts_btc_sources;

  if (useThin) {
    const layout = buildLayout(
      finalFeedEl ? renderSection("FINAL FEED", finalFeedEl) : null,
      renderSection("DEX", renderDexTableFromSnapshot(prices.dex_table)),
      renderSection("FOREX / AGGREGATORS", renderForexTableFromSnapshot(prices.forex_table)),
      renderCexTablesFromSnapshot(prices.cex_tables)
    );
    const sourcesEl = renderBtsBtcSourcesFromSnapshot(prices.bts_btc_sources, feed["BTS:BTC"]);
    const charts = [];
    if (sourcesEl) {
      const chartsRow = document.createElement("div");
      chartsRow.className = "charts-row";
      chartsRow.appendChild(sourcesEl.section);
      charts.push(sourcesEl);
      layout.appendChild(chartsRow);
    }
    card.appendChild(layout);
    outputEl.appendChild(card);
    renderBtsBtcChartPlotly(sourcesEl.chartEl, sourcesEl.title, sourcesEl.rows, sourcesEl.barWidth);
    setStatus(`Rendered snapshot for ${escapeHtml(account)}.`, "ok");
    return;
  }

  // Legacy path: derive everything in the browser (old snapshots).
  const layout = buildLayout(
    finalFeedEl ? renderSection("FINAL FEED", finalFeedEl) : null,
    renderSection("DEX", renderDexTable(dex)),
    renderSection("FOREX / AGGREGATORS", renderForexTable(forex)),
    renderCexTable(cex)
  );
  const sourcesEl = renderBtsBtcSourcesPlotly(prices);
  const allSourcesEl = renderBtsBtcAllSourcesPlotly(prices);
  const charts = [];
  if (sourcesEl || allSourcesEl) {
    const chartsRow = document.createElement("div");
    chartsRow.className = "charts-row";
    if (sourcesEl) {
      chartsRow.appendChild(sourcesEl.section);
      charts.push(sourcesEl);
    }
    if (allSourcesEl) {
      chartsRow.appendChild(allSourcesEl.section);
      charts.push(allSourcesEl);
    }
    layout.appendChild(chartsRow);
  }
  card.appendChild(layout);

  // Plotly needs elements attached to the DOM before newPlot looks them up by id
  outputEl.appendChild(card);
  for (const chart of charts) {
    renderBtsBtcChartPlotly(chart.chartEl, chart.title, chart.rows, chart.barWidth);
  }

  setStatus(`Rendered snapshot for ${escapeHtml(account)}.`, "ok");
}

function wrapTable(table) {
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  wrap.appendChild(table);
  return wrap;
}

function renderSection(title, el) {
  const section = document.createElement("section");
  section.className = "section";
  const titleEl = document.createElement("div");
  titleEl.className = "section-title";
  titleEl.textContent = title;
  section.appendChild(titleEl);
  if (el) section.appendChild(el);
  return section;
}

function buildTopRow(finalFeedEl, dexEl, forexEl) {
  const row = document.createElement("div");
  row.className = "tables-row";
  if (finalFeedEl) row.appendChild(finalFeedEl);
  if (dexEl) row.appendChild(dexEl);
  if (forexEl) row.appendChild(forexEl);
  return row;
}

function buildLayout(finalFeedEl, dexEl, forexEl, cexEl) {
  // DEX stacked above FOREX on the left, FINAL FEED to their right,
  // CEX below everything on all screen sizes.
  const left = document.createElement("div");
  left.className = "left-col";
  if (dexEl) left.appendChild(dexEl);
  if (forexEl) left.appendChild(forexEl);

  const top = document.createElement("div");
  top.className = "top-row";
  top.appendChild(left);
  if (finalFeedEl) top.appendChild(finalFeedEl);

  const container = document.createElement("div");
  container.className = "layout-container";
  container.appendChild(top);

  // CEX below everything
  if (cexEl) {
    container.appendChild(cexEl);
  }

  return container;
}

/* ---------------- FINAL FEED ---------------- */

function renderFinalFeedTable(feed) {
  const rows = Object.entries(feed || {})
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([pair, price]) => {
      const tr = document.createElement("tr");
      tr.className = "pair-header";
      tr.innerHTML = `<td class="pair">${escapeHtml(pair)}</td><td class="price cell-cyan">${escapeHtml(fmtNum(sigfig(price, 5)))}</td>`;
      return tr;
    });
  if (rows.length === 0) return null;
  const table = document.createElement("table");
  table.className = "honest final";
  const thead = document.createElement("thead");
  thead.innerHTML = `<th>pair</th><th>price</th>`;
  const tbody = document.createElement("tbody");
  for (const row of rows) tbody.appendChild(row);
  table.appendChild(thead);
  table.appendChild(tbody);
  return wrapTable(table);
}

/* ---------------- DEX ---------------- */

function renderDexTable(dex) {
  const last = dex && dex.last ? dex.last : {};
  const gateways = sortedUniq(Object.keys(last).map((k) => k.split(".")[0]));
  const tokens = sortedUniq(Object.keys(last).map((k) => k.split(".")[1]));

  if (gateways.length === 0 || tokens.length === 0) return null;

  // build matrix: header row = blank + tokens; then gateway rows
  const matrix = [[""].concat(tokens)];
  for (const gateway of gateways) {
    const row = [gateway];
    for (const token of tokens) {
      const key = `${gateway}.${token}`;
      const v = last[key];
      row.push(sigfig(v, 4));
    }
    matrix.push(row);
  }
  // transpose -> tokens become rows, gateways become columns (matches pricefeed_dex.py)
  const transposed = matrix[0].map((_, colIndex) =>
    matrix.map((row) => row[colIndex])
  );

  const table = document.createElement("table");
  table.className = "honest";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headerRow.innerHTML = `<th></th>${gateways.map((g) => `<th>${escapeHtml(g)}</th>`).join("")}`;
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const row of transposed) {
    const token = row[0];
    const tr = document.createElement("tr");
    const cells = [`<td class="pair cell-dim">${escapeHtml(token)}</td>`];
    for (let ci = 1; ci < row.length; ci++) {
      const v = row[ci];
      const num = sigfig(v, 4);
      let cls = "cell-yellow";
      if (v != null && v !== -1) cls = "cell-green";
      cells.push(`<td class="price ${cls}">${escapeHtml(fmtNum(num))}</td>`);
    }
    tr.innerHTML = cells.join("");
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return wrapTable(table);
}

/* ---------------- CEX ---------------- */

function renderCexTable(cex) {
  if (!cex || Object.keys(cex).length === 0) return null;

  const pairs = Object.keys(cex).sort();
  const quotes = ["BTC", "USD", "USDT"];

  const container = document.createElement("div");
  container.style.display = "block";
  container.style.gap = "12px";

  for (const quote of quotes) {
    const quotePairs = pairs.filter((p) => p.endsWith(":" + quote));
    if (quotePairs.length === 0) continue;

    // collect exchanges for this quote base (excluding _implied)
    const exchanges = new Set();
    for (const pair of quotePairs) {
      const data = cex[pair];
      if (data && data.data) {
        for (const ex of Object.keys(data.data)) {
          if (!ex.endsWith("_implied")) exchanges.add(ex);
        }
      }
    }
    const sortedEx = [...exchanges].sort();
    if (sortedEx.length === 0) continue;

    // build matrix: header row = blank + pairs/assets
    // each data row = exchange name + prices per pair
    // last row = median + median per pair
    const nPrices = [];
    for (const pair of quotePairs) {
      const data = cex[pair];
      nPrices.push(
        Object.values(data && data.data ? data.data : {}).filter(
          (v) => v != null && v !== -1
        ).length - 1
      );
    }

    const exSection = document.createElement("section");
    exSection.className = "section";
    const title = document.createElement("div");
    title.className = "section-title";
    title.textContent = `${quote} BASE`;
    exSection.appendChild(title);

    const table = document.createElement("table");
    table.className = "honest";
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.innerHTML = `<th></th>${quotePairs
      .map((pair, idx) => {
        const count = nPrices[idx] || 0;
        let cls = "cell-cyan";
        if (count >= 7) cls = "cell-white";
        else if (count >= 5) cls = "cell-yellow";
        else if (count >= 2) cls = "cell-red";
        return `<th class="${cls}">${escapeHtml(pair)}</th>`;
      })
      .join("")}`;
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    // exchange rows
    for (const ex of sortedEx) {
      const cells = [`<td class="pair cell-dim">${escapeHtml(ex)}</td>`];
      for (const pair of quotePairs) {
        const data = cex[pair];
        const v = data && data.data ? data.data[ex] : -1;
        let cls;
        if (v != null && v !== -1) cls = "cell-green";
        else cls = "cell-yellow";
        cells.push(`<td class="price ${cls}">${escapeHtml(fmtNum(sigfig(v, 4)))}</td>`);
      }
      const tr = document.createElement("tr");
      tr.innerHTML = cells.join("");
      tbody.appendChild(tr);
    }

    // median row
    const medianCells = [`<td class="pair cell-purple">median</td>`];
    for (const pair of quotePairs) {
      const data = cex[pair];
      const v = data && data.median != null ? data.median : -1;
      let cls;
      if (v != null && v !== -1) cls = "cell-cyan";
      else cls = "cell-yellow";
      medianCells.push(`<td class="price ${cls}">${escapeHtml(fmtNum(sigfig(v, 4)))}</td>`);
    }
    const medianTr = document.createElement("tr");
    medianTr.innerHTML = medianCells.join("");
    tbody.appendChild(medianTr);

    table.appendChild(tbody);
    exSection.appendChild(wrapTable(table));
    container.appendChild(exSection);
  }

  return container;
}

/* ---------------- FOREX ---------------- */

function renderForexTable(forex) {
  if (!forex || !forex.aggregate || Object.keys(forex.aggregate).length === 0) return null;

  const aggregate = forex.aggregate;
  const medians = forex.medians || {};
  const pairs = Object.keys(aggregate).sort();

  // collect all sources
  const sources = new Set();
  for (const entries of Object.values(aggregate)) {
    for (const entry of entries) {
      if (entry && entry[1]) sources.add(entry[1]);
    }
  }
  const sortedSources = [...sources].sort();

  // matrix: rows = sources + median, columns = pairs
  const rows = [];
  for (const src of sortedSources) {
    const row = [src];
    for (const pair of pairs) {
      const entries = aggregate[pair] || [];
      const found = entries.find((e) => e && e[1] === src);
      row.push(found ? found[0] : -1);
    }
    rows.push(row);
  }
  const medianRow = ["median"];
  for (const pair of pairs) {
    medianRow.push(medians[pair] && medians[pair][0] != null ? medians[pair][0] : -1);
  }
  rows.push(medianRow);

  const nPrices = pairs.map((pair) => (medians[pair] ? medians[pair][1] : 0));

  const table = document.createElement("table");
  table.className = "honest";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headerRow.innerHTML = `<th></th>${pairs
    .map(
      (pair, idx) => {
        const count = nPrices[idx] || 0;
        let cls = "cell-cyan";
        if (count >= 7) cls = "cell-white";
        else if (count >= 5) cls = "cell-yellow";
        else if (count >= 2) cls = "cell-red";
        return `<th class="${cls}">${escapeHtml(pair)}</th>`;
      }
    )
    .join("")}`;
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (let rdx = 0; rdx < rows.length; rdx++) {
    const row = rows[rdx];
    const srcName = row[0];
    const isMedian = rdx >= sortedSources.length;
    const cells = [
      `<td class="pair ${isMedian ? "cell-purple" : "cell-dim"}">${escapeHtml(srcName)}</td>`,
    ];
    for (let idx = 0; idx < pairs.length; idx++) {
      const v = row[idx + 1];
      let cls;
      if (isMedian) cls = "cell-cyan";
      else if (v != null && v !== -1) cls = "cell-green";
      else cls = "cell-yellow";
      cells.push(`<td class="price ${cls}">${escapeHtml(fmtNum(sigfig(v, 4)))}</td>`);
    }
    const tr = document.createElement("tr");
    tr.innerHTML = cells.join("");
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return wrapTable(table);
}

function sortedUniq(arr) {
  return [...new Set(arr)].sort();
}

/* ---------------- THIN SNAPSHOT RENDERERS (pre-computed tables) ---------------- */

// Display a price cell; values are already sigfig'd by the producer.
function cellPrice(v) {
  if (v == null || v === -1) return "—";
  return fmtNum(v);
}

// DEX: pre-computed {gateways, tokens, rows: [{token, values: {gateway: price}}]}
function renderDexTableFromSnapshot(dex_table) {
  if (!dex_table) return null;
  const { gateways, tokens, rows } = dex_table;
  const table = document.createElement("table");
  table.className = "honest";
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headerRow.innerHTML = `<th></th>${gateways.map((g) => `<th>${escapeHtml(g)}</th>`).join("")}`;
  thead.appendChild(headerRow);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  for (const row of rows) {
    const cells = [`<td class="pair cell-dim">${escapeHtml(row.token)}</td>`];
    for (const g of gateways) {
      const v = row.values[g];
      let cls = "cell-yellow";
      if (v != null && v !== -1) cls = "cell-green";
      cells.push(`<td class="price ${cls}">${cellPrice(v)}</td>`);
    }
    const tr = document.createElement("tr");
    tr.innerHTML = cells.join("");
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return wrapTable(table);
}

// CEX: pre-computed [{quote, pairs, exchanges, rows: [{name, values: {pair: price}}, {name: "median"}]}]
function renderCexTablesFromSnapshot(cex_tables) {
  if (!cex_tables || cex_tables.length === 0) return null;
  const container = document.createElement("div");
  container.style.display = "block";
  container.style.gap = "12px";
  for (const t of cex_tables) {
    const { quote, pairs, exchanges, rows } = t;
    const exSection = document.createElement("section");
    exSection.className = "section";
    const title = document.createElement("div");
    title.className = "section-title";
    title.textContent = `${quote} BASE`;
    exSection.appendChild(title);
    const table = document.createElement("table");
    table.className = "honest";
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.innerHTML = `<th></th>${pairs.map((p) => `<th>${escapeHtml(p)}</th>`).join("")}`;
    thead.appendChild(headerRow);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    for (const row of rows) {
      const isMedian = row.name === "median";
      const cells = [
        `<td class="pair ${isMedian ? "cell-purple" : "cell-dim"}">${escapeHtml(row.name)}</td>`,
      ];
      for (const p of pairs) {
        const v = row.values[p];
        let cls;
        if (isMedian) cls = "cell-cyan";
        else if (v != null && v !== -1) cls = "cell-green";
        else cls = "cell-yellow";
        cells.push(`<td class="price ${cls}">${cellPrice(v)}</td>`);
      }
      const tr = document.createElement("tr");
      tr.innerHTML = cells.join("");
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    exSection.appendChild(wrapTable(table));
    container.appendChild(exSection);
  }
  return container;
}

// FOREX: pre-computed {pairs, sources, rows: [{source, values: {pair: price}}, {source: "median"}]}
function renderForexTableFromSnapshot(forex_table) {
  if (!forex_table) return null;
  const { pairs, sources, rows } = forex_table;
  const table = document.createElement("table");
  table.className = "honest";
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headerRow.innerHTML = `<th></th>${pairs.map((p) => `<th>${escapeHtml(p)}</th>`).join("")}`;
  thead.appendChild(headerRow);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  for (let rdx = 0; rdx < rows.length; rdx++) {
    const row = rows[rdx];
    const isMedian = row.source === "median";
    const cells = [
      `<td class="pair ${isMedian ? "cell-purple" : "cell-dim"}">${escapeHtml(row.source)}</td>`,
    ];
    for (const p of pairs) {
      const v = row.values[p];
      let cls;
      if (isMedian) cls = "cell-cyan";
      else if (v != null && v !== -1) cls = "cell-green";
      else cls = "cell-yellow";
      cells.push(`<td class="price ${cls}">${cellPrice(v)}</td>`);
    }
    const tr = document.createElement("tr");
    tr.innerHTML = cells.join("");
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return wrapTable(table);
}

// BTS:BTC sources: pre-computed [{name, kind, price}] — only math is deviation vs final
function computeBtsBtcSourcesFromSnapshot(bts_btc_sources, final) {
  if (!bts_btc_sources || bts_btc_sources.length === 0 || !final) return null;
  const rows = bts_btc_sources.map((s) => ({
    name: s.name,
    kind: s.kind,
    price: s.price,
    change: final && final > 0 ? (s.price / final - 1) * 100 : null,
  }));
  return { final, rows };
}

function renderBtsBtcSourcesFromSnapshot(bts_btc_sources, final) {
  const result = computeBtsBtcSourcesFromSnapshot(bts_btc_sources, final);
  if (!result) return null;
  const { rows } = result;
  const validRows = rows.filter((r) => typeof r.change === "number" && Number.isFinite(r.change));
  if (validRows.length === 0) return null;
  const section = document.createElement("section");
  section.className = "section btsbtc-per-source";
  const title = document.createElement("div");
  title.className = "section-title";
  const titleText = document.createElement("span");
  titleText.textContent = "BTS:BTC PER SOURCE";
  title.appendChild(titleText);
  const subtitle = document.createElement("span");
  subtitle.className = "sub";
  subtitle.textContent = `final ${fmtNum(sigfig(final, 5))} · each source's price deviation vs final`;
  title.appendChild(subtitle);
  section.appendChild(title);
  const wrap = document.createElement("div");
  wrap.className = "chart-wrap";
  const chartDiv = document.createElement("div");
  chartDiv.id = "btsbtc-per-source-thin";
  wrap.appendChild(chartDiv);
  section.appendChild(wrap);
  return { section, chartEl: chartDiv, title: "BTS:BTC per Source (pre-computed)", rows: validRows, barWidth: 0.8 };
}


/* ---------------- BTS:BTC SOURCES ---------------- */

// Mirrors the BTS:BTC median inputs in process_data() in HONEST.py.
function computeBtsBtcSources(prices) {
  const cex = (prices && prices.cex) || {};
  const dex = (prices && prices.dex) || {};
  const forex = (prices && prices.forex) || {};
  const feed = (prices && prices.feed) || {};
  const final = typeof feed["BTS:BTC"] === "number" ? feed["BTS:BTC"] : null;

  const groups = [];

  // DEX: every gateway contributes one averaged BTC price (matches
  // gather_dex_btsbtc / process_data() in HONEST.py). Group non-BTC quotes by
  // gateway, convert each to BTC terms, then average into one price per
  // gateway. Which gateways qualify is read straight from the snapshot
  // (dex.last + cex medians), not hardcoded here.
  const dexLast = dex.last || {};
  const dexByGateway = {};
  for (const [name, price] of Object.entries(dexLast)) {
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0)
      continue;
    const gateway = name.split(".")[0];
    if (!(gateway in dexByGateway)) dexByGateway[gateway] = [];
    let converted = null;
    if (name.includes("BTC")) {
      converted = price;
    } else {
      const token = name.split(".")[1];
      const quotePair = cex[`${token}:BTC`];
      if (quotePair && typeof quotePair.median === "number" && quotePair.median > 0) {
        converted = price * quotePair.median;
      } else {
        const basePair = cex[`BTC:${token}`];
        if (basePair && typeof basePair.median === "number" && basePair.median > 0) {
          converted = price / basePair.median;
        }
      }
    }
    if (converted != null) dexByGateway[gateway].push(converted);
  }
  const dexRows = [];
  for (const [gateway, vals] of Object.entries(dexByGateway)) {
    dexRows.push({ name: gateway, price: vals.reduce((a, b) => a + b, 0) / vals.length });
  }
  groups.push({ kind: "DEX", rows: dexRows });

  // CEX: each exchange's BTS:USDT over the BTC:USDT median, matching HONEST.py.
  // _implied entries are intermediaries - exclude so each exchange appears once.
  const btsUsdt = (cex["BTS:USDT"] && cex["BTS:USDT"].data) || {};
  const btcUsdtMedian =
    cex["BTC:USDT"] && typeof cex["BTC:USDT"].median === "number" ? cex["BTC:USDT"].median : null;
  const cexRows = [];
  if (btcUsdtMedian > 0) {
    for (const [exchange, btsPrice] of Object.entries(btsUsdt)) {
      if (exchange.endsWith("_implied")) continue;
      if (typeof btsPrice === "number") {
        cexRows.push({ name: exchange, price: btsPrice / btcUsdtMedian });
      }
    }
  }
  groups.push({ kind: "CEX", rows: cexRows });

  // AGG: forex BTS:USD over the BTC:USD median.
  const btcUsd =
    cex["BTC:USD"] && typeof cex["BTC:USD"].median === "number" ? cex["BTC:USD"].median : null;
  const aggRows = [];
  const agg =
    forex.aggregate && Array.isArray(forex.aggregate["BTS:USD"]) ? forex.aggregate["BTS:USD"] : [];
  if (btcUsd) {
    for (const entry of agg) {
      if (Array.isArray(entry) && typeof entry[0] === "number" && entry[1]) {
        aggRows.push({ name: entry[1], price: entry[0] / btcUsd });
      }
    }
  }
  groups.push({ kind: "AGG", rows: aggRows });

  // Drop invalid prices, compute the change, and sort by absolute change.
  for (const group of groups) {
    group.rows = group.rows.filter(
      (row) => typeof row.price === "number" && Number.isFinite(row.price) && row.price > 0
    );
    for (const row of group.rows) {
      row.change = final && final > 0 ? (row.price / final - 1) * 100 : null;
    }
    group.rows.sort((a, b) => {
      const aChange = a.change == null ? -Infinity : Math.abs(a.change);
      const bChange = b.change == null ? -Infinity : Math.abs(b.change);
      return bChange - aChange;
    });
  }

  return { final, groups: groups.filter((group) => group.rows.length > 0) };
}

// All BTS:BTC sources: every price HONEST.py includes in the final BTS:BTC
// median, computed straight from the snapshot (dex.last + cex medians +
// forex aggregate), not hardcoded. One row per source:
//   DEX: one averaged BTC price per gateway (matches gather_dex_btsbtc)
//   CEX: raw BTS:BTC price per exchange (matches cex["BTS:BTC"]["data"])
//   AGG: forex BTS:USD per source, converted to BTC terms (matches process_data)
function computeBtsBtcAllSources(prices) {
  const cex = prices.cex || {};
  const dex = prices.dex || {};
  const forex = prices.forex || {};
  const feed = prices.feed || {};
  const final =
    typeof feed["BTS:BTC"] === "number" ? feed["BTS:BTC"] : null;
  const rows = [];

  // DEX: group non-BTC quotes by gateway, convert each to BTC terms, then
  // average into one price per gateway (each gateway contributes one price).
  const dexLast = dex.last || {};
  const byGateway = {};
  for (const [name, price] of Object.entries(dexLast)) {
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0)
      continue;
    const gateway = name.split(".")[0];
    if (!(gateway in byGateway)) byGateway[gateway] = [];
    let converted = null;
    if (name.includes("BTC")) {
      converted = price;
    } else {
      const token = name.split(".")[1];
      const quotePair = cex[`${token}:BTC`];
      if (quotePair && typeof quotePair.median === "number" && quotePair.median > 0) {
        converted = price * quotePair.median;
      } else {
        const basePair = cex[`BTC:${token}`];
        if (basePair && typeof basePair.median === "number" && basePair.median > 0) {
          converted = price / basePair.median;
        }
      }
    }
    if (converted != null) byGateway[gateway].push(converted);
  }
  for (const [gateway, vals] of Object.entries(byGateway)) {
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    rows.push({
      name: gateway,
      price: avg,
      kind: "DEX",
      change: final && final > 0 ? (avg / final - 1) * 100 : null,
    });
  }

  // CEX: raw BTS:BTC price per exchange (matches cex["BTS:BTC"]["data"]).
  const btcData =
    cex["BTS:BTC"] && cex["BTS:BTC"].data ? cex["BTS:BTC"].data : {};
  for (const [exchange, price] of Object.entries(btcData)) {
    if (exchange.endsWith("_implied")) continue;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0)
      continue;
    rows.push({
      name: exchange,
      price,
      kind: "CEX",
      change: final && final > 0 ? (price / final - 1) * 100 : null,
    });
  }

  // AGG: forex BTS:USD per source, converted to BTC terms (matches process_data).
  const btcusdMedian =
    cex["BTC:USD"] && typeof cex["BTC:USD"].median === "number"
      ? cex["BTC:USD"].median
      : null;
  const agg =
    forex.aggregate && Array.isArray(forex.aggregate["BTS:USD"])
      ? forex.aggregate["BTS:USD"]
      : [];
  if (btcusdMedian > 0) {
    for (const entry of agg) {
      if (Array.isArray(entry) && typeof entry[0] === "number" && entry[1]) {
        const price = entry[0] / btcusdMedian;
        if (Number.isFinite(price) && price > 0) {
          rows.push({
            name: entry[1],
            price,
            kind: "AGG",
            change: final && final > 0 ? (price / final - 1) * 100 : null,
          });
        }
      }
    }
  }

  rows.sort((a, b) => {
    const aValue = typeof a.change === "number" ? a.change : Infinity;
    const bValue = typeof b.change === "number" ? b.change : Infinity;
    return aValue - bValue;
  });
  return { final, rows };
}

const BTSBTC_GROUP_COLORS = { DEX: "#8cf", CEX: "#6f6", AGG: "#c9f" };

function btsBtcColors(rows) {
  return rows.map((row) => BTSBTC_GROUP_COLORS[row.kind] || "#8cf");
}

function btsBtcLayout(barWidth) {
  return {
    margin: { l: 60, r: 20, t: 40, b: 90 },
    showlegend: false,
    bargap: 0.15,
    paper_bgcolor: "#0d1014",
    plot_bgcolor: "#0d1014",
    font: { color: "#e0e0e0", size: 11 },
    xaxis: {
      tickangle: -45,
      automargin: true,
      tickfont: { size: 10, color: "#999" },
      gridcolor: "#2a2a2a",
      zerolinecolor: "#666",
    },
    yaxis: {
      title: "Deviation vs final (%)",
      zeroline: true,
      zerolinecolor: "#666",
      tickformat: ".2f",
      tickfont: { size: 10, color: "#999" },
      gridcolor: "#2a2a2a",
    },
    shapes: [
      {
        type: "line",
        x0: 0,
        x1: 1,
        xref: "paper",
        y0: 0,
        y1: 0,
        line: { color: "#666", width: 1 },
      },
    ],
  };
}

function renderBtsBtcChartPlotly(containerEl, title, rows, barWidth) {
  const validRows = rows.filter(
    (row) => typeof row.change === "number" && Number.isFinite(row.change)
  );
  if (validRows.length === 0) return;

  const data = [
    {
      x: validRows.map((r) => r.name),
      y: validRows.map((r) => r.change),
      type: "bar",
      marker: { color: btsBtcColors(validRows) },
      width: barWidth,
      hovertemplate: "%{x}<br>%{y:.2f}% vs final<extra></extra>",
    },
  ];

  const layout = btsBtcLayout(barWidth);
  layout.title = { text: title, x: 0.5, xanchor: "center" };

  Plotly.newPlot(containerEl, data, layout, { responsive: true });
}

function renderBtsBtcSourcesPlotly(prices) {
  const { final, groups } = computeBtsBtcSources(prices);
  if (groups.length === 0 || !final) return null;

  const rows = [];
  for (const group of groups) {
    for (const row of group.rows) rows.push({ ...row, kind: group.kind });
  }
  rows.sort((a, b) => {
    const aValue = typeof a.change === "number" ? a.change : Infinity;
    const bValue = typeof b.change === "number" ? b.change : Infinity;
    return aValue - bValue;
  });

  const section = document.createElement("section");
  section.className = "section btsbtc-sources";

  const title = document.createElement("div");
  title.className = "section-title";
  const titleText = document.createElement("span");
  titleText.textContent = "BTS:BTC SOURCES";
  title.appendChild(titleText);
  const subtitle = document.createElement("span");
  subtitle.className = "sub";
  subtitle.textContent = `final ${fmtNum(sigfig(final, 5))} · deviation vs final`;
  title.appendChild(subtitle);
  section.appendChild(title);

  const wrap = document.createElement("div");
  wrap.className = "chart-wrap";
  const chartDiv = document.createElement("div");
  chartDiv.id = "btsbtc-sources-plotly";
  wrap.appendChild(chartDiv);
  section.appendChild(wrap);

  return {
    section,
    chartEl: chartDiv,
    title: "BTS:BTC Sources (grouped by kind)",
    rows,
    barWidth: 0.5,
  };
}

function renderBtsBtcAllSourcesPlotly(prices) {
  const { final, rows } = computeBtsBtcAllSources(prices);
  if (rows.length === 0 || !final) return null;

  const sorted = [...rows].sort((a, b) => {
    const aValue = typeof a.change === "number" ? a.change : Infinity;
    const bValue = typeof b.change === "number" ? b.change : Infinity;
    return aValue - bValue;
  });

  const section = document.createElement("section");
  section.className = "section btsbtc-per-source";

  const title = document.createElement("div");
  title.className = "section-title";
  const titleText = document.createElement("span");
  titleText.textContent = "BTS:BTC PER SOURCE";
  title.appendChild(titleText);
  const subtitle = document.createElement("span");
  subtitle.className = "sub";
  subtitle.textContent = `final ${fmtNum(sigfig(final, 5))} · each source's price deviation vs final`;
  title.appendChild(subtitle);
  section.appendChild(title);

  const wrap = document.createElement("div");
  wrap.className = "chart-wrap";
  const chartDiv = document.createElement("div");
  chartDiv.id = "btsbtc-per-source-plotly";
  wrap.appendChild(chartDiv);
  section.appendChild(wrap);

  return {
    section,
    chartEl: chartDiv,
    title: "BTS:BTC per Source",
    rows: sorted,
    barWidth: 0.8,
  };
}

// Kick off
loadPublishers();
