(function () {
  const WATCHLIST_STORAGE_KEY = "earnings-compass-watchlist";

  const state = {
    selectedCompanyId: earningsDataset[0].id,
    selectedMetric: "",
    searchQuery: "",
    showWatchlistOnly: false,
    watchlist: [],
    weights: {
      growth: 40,
      profitability: 35,
      predictability: 25
    }
  };

  const elements = {
    companyCount: document.getElementById("company-count"),
    companyList: document.getElementById("company-list"),
    tickerSearch: document.getElementById("ticker-search"),
    searchResults: document.getElementById("search-results"),
    watchlistFilter: document.getElementById("watchlist-filter"),
    watchlistCount: document.getElementById("watchlist-count"),
    heroCompany: document.getElementById("hero-company"),
    heroSummary: document.getElementById("hero-summary"),
    heroDecision: document.getElementById("hero-decision"),
    heroScore: document.getElementById("hero-score"),
    heroQuarter: document.getElementById("hero-quarter"),
    watchlistToggle: document.getElementById("watchlist-toggle"),
    snapshotGrid: document.getElementById("snapshot-grid"),
    metricSelect: document.getElementById("metric-select"),
    trendChart: document.getElementById("trend-chart"),
    forecastCard: document.getElementById("forecast-card"),
    scoreBreakdown: document.getElementById("score-breakdown"),
    historyBody: document.getElementById("history-body"),
    growthWeight: document.getElementById("growth-weight"),
    profitabilityWeight: document.getElementById("profitability-weight"),
    predictabilityWeight: document.getElementById("predictability-weight"),
    growthValue: document.getElementById("growth-value"),
    profitabilityValue: document.getElementById("profitability-value"),
    predictabilityValue: document.getElementById("predictability-value")
  };

  function getCompanyById(companyId) {
    return earningsDataset.find((company) => company.id === companyId);
  }

  function safeLocalStorage() {
    try {
      return window.localStorage;
    } catch (error) {
      return null;
    }
  }

  function loadWatchlist() {
    const storage = safeLocalStorage();
    if (!storage) {
      return [];
    }

    try {
      const parsed = JSON.parse(storage.getItem(WATCHLIST_STORAGE_KEY) || "[]");
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.filter((companyId) => getCompanyById(companyId));
    } catch (error) {
      return [];
    }
  }

  function persistWatchlist() {
    const storage = safeLocalStorage();
    if (!storage) {
      return;
    }

    storage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(state.watchlist));
  }

  function isWatched(companyId) {
    return state.watchlist.includes(companyId);
  }

  function visibleCompanies() {
    if (!state.showWatchlistOnly) {
      return earningsDataset;
    }

    return earningsDataset.filter((company) => isWatched(company.id));
  }

  function normalizedSearchQuery() {
    return state.searchQuery.trim().toLowerCase();
  }

  function matchedCompanies() {
    const query = normalizedSearchQuery();
    if (!query) {
      return [];
    }

    return earningsDataset
      .filter((company) => {
        const haystack = [
          company.name,
          company.ticker,
          company.sector,
          company.notes || ""
        ].join(" ").toLowerCase();

        return haystack.includes(query);
      })
      .sort((left, right) => {
        const leftTicker = left.ticker.toLowerCase();
        const rightTicker = right.ticker.toLowerCase();
        const leftName = left.name.toLowerCase();
        const rightName = right.name.toLowerCase();

        const leftExact = leftTicker === query || leftName === query;
        const rightExact = rightTicker === query || rightName === query;
        if (leftExact !== rightExact) {
          return leftExact ? -1 : 1;
        }

        const leftStarts = leftTicker.startsWith(query) || leftName.startsWith(query);
        const rightStarts = rightTicker.startsWith(query) || rightName.startsWith(query);
        if (leftStarts !== rightStarts) {
          return leftStarts ? -1 : 1;
        }

        return left.name.localeCompare(right.name);
      })
      .slice(0, 6);
  }

  function ensureValidSelection() {
    const companies = visibleCompanies();
    if (companies.length === 0) {
      return;
    }

    if (!companies.some((company) => company.id === state.selectedCompanyId)) {
      state.selectedCompanyId = companies[0].id;
    }
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function formatCurrency(value) {
    if (value === null || value === undefined) {
      return "N/A";
    }

    if (value >= 1000) {
      return `$${(value / 1000).toFixed(2)}B`;
    }

    return `$${value.toFixed(1)}M`;
  }

  function formatPercent(value) {
    return value === null || value === undefined ? "N/A" : `${value.toFixed(0)}%`;
  }

  function formatMetricValue(metricKey, value) {
    if (value === null || value === undefined) {
      return "N/A";
    }

    if (metricKey === "revenue" || metricKey === "freeCashFlow") {
      return formatCurrency(value);
    }

    if (metricKey === "freeCashFlowMarginPct" || metricKey === "revenueGrowthPct") {
      return formatPercent(value);
    }

    if (metricKey === "dau") {
      return value >= 10 ? `${value.toFixed(1)}M` : `${value.toFixed(2)}B`;
    }

    if (metricKey === "rps") {
      return `${value.toFixed(0)}k`;
    }

    return `${value}`;
  }

  function normalizeScore(raw, min, max) {
    return clamp(((raw - min) / (max - min)) * 100, 0, 100);
  }

  function guideSentimentScore(sentiment) {
    if (sentiment === "positive") {
      return 85;
    }
    if (sentiment === "neutral") {
      return 60;
    }
    return 35;
  }

  function computeScores(company) {
    const latest = company.quarters[0];
    const previous = company.quarters[1] || latest;

    const growthRaw = latest.revenueGrowthPct * 0.55
      + (latest.rps || 0) * 0.35
      + ((latest.dau || 0) * (latest.dau < 10 ? 12 : 1)) * 0.1;

    const profitabilityRaw = latest.freeCashFlowMarginPct * 2.3
      + (latest.freeCashFlow - previous.freeCashFlow) * 0.15
      + latest.revenueGrowthPct * 0.25;

    const predictabilityRaw = guideSentimentScore(latest.guideSentiment) * 0.6
      + (latest.freeCashFlowMarginPct >= previous.freeCashFlowMarginPct ? 20 : 5)
      + (latest.revenueGrowthPct >= previous.revenueGrowthPct ? 15 : 5);

    const growthScore = normalizeScore(growthRaw, 10, 55);
    const profitabilityScore = normalizeScore(profitabilityRaw, 5, 90);
    const predictabilityScore = clamp(predictabilityRaw, 0, 100);

    const totalScore = (
      growthScore * (state.weights.growth / 100) +
      profitabilityScore * (state.weights.profitability / 100) +
      predictabilityScore * (state.weights.predictability / 100)
    );

    return {
      growthScore,
      profitabilityScore,
      predictabilityScore,
      totalScore
    };
  }

  function getDecisionLabel(score) {
    if (score >= 78) {
      return "Accumulate";
    }
    if (score >= 62) {
      return "Watch";
    }
    return "High Caution";
  }

  function buildSummary(company, scores) {
    const latest = company.quarters[0];
    return `${company.name} posted ${latest.revenueGrowthPct}% YoY revenue growth with ${latest.freeCashFlowMarginPct}% free cash flow margin in ${latest.quarter}. ${latest.keyTakeaway} Current weighting gives it a ${getDecisionLabel(scores.totalScore).toLowerCase()} stance based on growth, profitability, and guide consistency.`;
  }

  function renderCompanyList() {
    const companies = visibleCompanies();
    elements.companyCount.textContent = state.showWatchlistOnly
      ? `${companies.length} shown`
      : `${earningsDataset.length} tracked`;
    elements.watchlistCount.textContent = `${state.watchlist.length} saved`;
    elements.watchlistFilter.classList.toggle("active", state.showWatchlistOnly);
    elements.watchlistFilter.setAttribute("aria-pressed", String(state.showWatchlistOnly));
    elements.companyList.innerHTML = "";

    if (companies.length === 0) {
      elements.companyList.innerHTML = '<div class="empty-state">Your watchlist is empty. Save companies from the main panel to keep a focused list here.</div>';
      return;
    }

    companies.forEach((company) => {
      const scores = computeScores(company);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `company-button${company.id === state.selectedCompanyId ? " active" : ""}`;
      button.innerHTML = `
        <div class="company-button-head">
          <strong>${company.name} (${company.ticker})</strong>
          <span class="star-indicator">${isWatched(company.id) ? "★" : "☆"}</span>
        </div>
        <span>${company.sector} · Score ${scores.totalScore.toFixed(0)}</span>
      `;
      button.addEventListener("click", () => {
        state.selectedCompanyId = company.id;
        syncMetricSelection();
        render();
      });
      elements.companyList.appendChild(button);
    });
  }

  function renderSearchResults() {
    const query = normalizedSearchQuery();
    if (!query) {
      elements.searchResults.innerHTML = "";
      return;
    }

    const results = matchedCompanies();
    if (results.length === 0) {
      elements.searchResults.innerHTML = '<div class="empty-state">No companies in the current dataset matched that search.</div>';
      return;
    }

    elements.searchResults.innerHTML = "";
    results.forEach((company) => {
      const row = document.createElement("div");
      row.className = "search-result";
      row.innerHTML = `
        <div>
          <strong>${company.name} (${company.ticker})</strong>
          <span>${company.sector}</span>
        </div>
        <button class="toggle-chip${isWatched(company.id) ? " active" : ""}" type="button">
          ${isWatched(company.id) ? "Saved" : "Add"}
        </button>
      `;

      row.querySelector("button").addEventListener("click", () => {
        state.selectedCompanyId = company.id;
        syncMetricSelection();
        toggleWatchlist(company.id);
      });

      row.querySelector("div").addEventListener("click", () => {
        state.selectedCompanyId = company.id;
        syncMetricSelection();
        render();
      });

      elements.searchResults.appendChild(row);
    });
  }

  function syncMetricSelection() {
    const company = getCompanyById(state.selectedCompanyId);
    const metrics = availableMetrics(company);
    if (!metrics.some((metric) => metric.key === state.selectedMetric)) {
      state.selectedMetric = company.coreMetricLabel === "DAU" ? "dau" : "rps";
      if (!metrics.some((metric) => metric.key === state.selectedMetric)) {
        state.selectedMetric = "revenue";
      }
    }
  }

  function availableMetrics(company) {
    const metricCatalog = [
      { key: "revenue", label: "Revenue" },
      { key: "revenueGrowthPct", label: "Revenue Growth %" },
      { key: "freeCashFlow", label: "Free Cash Flow" },
      { key: "freeCashFlowMarginPct", label: "FCF Margin %" },
      { key: "rps", label: "RPS" },
      { key: "dau", label: "DAU / Usage" }
    ];

    return metricCatalog.filter((metric) =>
      company.quarters.some((quarter) => quarter[metric.key] !== null && quarter[metric.key] !== undefined)
    );
  }

  function renderMetricSelect(company) {
    const metrics = availableMetrics(company);
    elements.metricSelect.innerHTML = "";

    metrics.forEach((metric) => {
      const option = document.createElement("option");
      option.value = metric.key;
      option.textContent = metric.label;
      option.selected = metric.key === state.selectedMetric;
      elements.metricSelect.appendChild(option);
    });
  }

  function metricSeries(company, metricKey) {
    return company.quarters
      .slice()
      .reverse()
      .map((quarter) => ({
        quarter: quarter.quarter,
        value: quarter[metricKey]
      }))
      .filter((point) => point.value !== null && point.value !== undefined);
  }

  function renderChart(company) {
    const series = metricSeries(company, state.selectedMetric);
    if (series.length === 0) {
      elements.trendChart.innerHTML = '<p class="empty-state">No data available for this metric yet.</p>';
      return;
    }

    const width = 560;
    const height = 250;
    const padding = 30;
    const values = series.map((point) => point.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;

    const points = series.map((point, index) => {
      const x = padding + (index * ((width - padding * 2) / Math.max(series.length - 1, 1)));
      const y = height - padding - (((point.value - min) / range) * (height - padding * 2));
      return { ...point, x, y };
    });

    const linePath = points.map((point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    ).join(" ");

    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(height - padding).toFixed(2)} L ${points[0].x.toFixed(2)} ${(height - padding).toFixed(2)} Z`;

    elements.trendChart.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${company.name} ${state.selectedMetric} trend">
        <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="rgba(59,43,27,0.15)" />
        <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" stroke="rgba(59,43,27,0.15)" />
        <path class="chart-area" d="${areaPath}"></path>
        <path class="chart-line" d="${linePath}"></path>
        ${points.map((point) => `
          <circle class="chart-dot" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="5"></circle>
          <text class="axis-label" x="${point.x.toFixed(2)}" y="${height - 8}" text-anchor="middle">${point.quarter.replace(" ", "")}</text>
        `).join("")}
        <text class="axis-label" x="${padding}" y="${padding - 8}">${formatMetricValue(state.selectedMetric, max)}</text>
        <text class="axis-label" x="${padding}" y="${height - padding + 16}">${formatMetricValue(state.selectedMetric, min)}</text>
      </svg>
      <p class="sparkline-note">
        Tracking ${elements.metricSelect.options[elements.metricSelect.selectedIndex].text.toLowerCase()} across the last ${series.length} reported quarters.
      </p>
    `;
  }

  function renderSnapshot(company) {
    const latest = company.quarters[0];
    const previous = company.quarters[1] || latest;
    const cards = [
      {
        label: "Revenue",
        value: formatCurrency(latest.revenue),
        context: `${formatPercent(latest.revenueGrowthPct)} YoY`
      },
      {
        label: "Free Cash Flow",
        value: formatCurrency(latest.freeCashFlow),
        context: `${formatPercent(latest.freeCashFlowMarginPct)} margin`
      },
      {
        label: company.coreMetricLabel,
        value: company.coreMetricLabel === "DAU" ? formatMetricValue("dau", latest.dau) : formatMetricValue("rps", latest.rps),
        context: `${formatChange(company.coreMetricLabel === "DAU" ? latest.dau - previous.dau : latest.rps - previous.rps)} vs prior quarter`
      },
      {
        label: "Forecast Tone",
        value: latest.guideSentiment.charAt(0).toUpperCase() + latest.guideSentiment.slice(1),
        context: latest.forecast
      }
    ];

    elements.snapshotGrid.innerHTML = cards.map((card) => `
      <div class="stat-card">
        <span class="stat-label">${card.label}</span>
        <span class="stat-value">${card.value}</span>
        <span class="stat-context">${card.context}</span>
      </div>
    `).join("");
  }

  function formatChange(value) {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return "N/A";
    }
    const prefix = value > 0 ? "+" : "";
    if (Math.abs(value) >= 10) {
      return `${prefix}${value.toFixed(0)}`;
    }
    return `${prefix}${value.toFixed(2)}`;
  }

  function renderForecast(company) {
    const latest = company.quarters[0];
    const previous = company.quarters[1] || latest;
    const setupItems = [
      {
        title: "Management Guidance",
        copy: latest.guide
      },
      {
        title: "Operating Forecast",
        copy: latest.forecast
      },
      {
        title: "What To Monitor",
        copy: `${company.coreMetricLabel} moved from ${
          company.coreMetricLabel === "DAU" ? formatMetricValue("dau", previous.dau) : formatMetricValue("rps", previous.rps)
        } to ${
          company.coreMetricLabel === "DAU" ? formatMetricValue("dau", latest.dau) : formatMetricValue("rps", latest.rps)
        }. Confirm whether that trend keeps translating into revenue and free cash flow.`
      }
    ];

    elements.forecastCard.innerHTML = setupItems.map((item) => `
      <div class="forecast-item">
        <strong>${item.title}</strong>
        <span>${item.copy}</span>
      </div>
    `).join("");
  }

  function renderScoreBreakdown(company, scores) {
    const reasons = [
      {
        label: "Growth",
        score: scores.growthScore,
        copy: `Revenue growth of ${latestQuarter(company).revenueGrowthPct}% and healthy ${company.coreMetricLabel} momentum.`
      },
      {
        label: "Profitability",
        score: scores.profitabilityScore,
        copy: `${formatPercent(latestQuarter(company).freeCashFlowMarginPct)} free cash flow margin with improving cash output.`
      },
      {
        label: "Predictability",
        score: scores.predictabilityScore,
        copy: `Guide tone is ${latestQuarter(company).guideSentiment} and operating consistency remains ${scores.predictabilityScore >= 70 ? "solid" : "mixed"}.`
      }
    ];

    elements.scoreBreakdown.innerHTML = reasons.map((reason) => `
      <div class="score-row">
        <strong>${reason.label}: ${reason.score.toFixed(0)}</strong>
        <span>${reason.copy}</span>
        <div class="score-meter"><span style="width:${reason.score.toFixed(0)}%"></span></div>
      </div>
    `).join("");
  }

  function latestQuarter(company) {
    return company.quarters[0];
  }

  function renderHistory(company) {
    elements.historyBody.innerHTML = company.quarters.map((quarter) => `
      <tr>
        <td>${quarter.quarter}</td>
        <td>${formatCurrency(quarter.revenue)}</td>
        <td>${formatPercent(quarter.revenueGrowthPct)}</td>
        <td>${formatCurrency(quarter.freeCashFlow)}</td>
        <td>${formatPercent(quarter.freeCashFlowMarginPct)}</td>
        <td>${formatMetricValue("rps", quarter.rps)}</td>
        <td>${formatMetricValue("dau", quarter.dau)}</td>
        <td><span class="badge ${quarter.guideSentiment}">${quarter.guideSentiment}</span></td>
      </tr>
    `).join("");
  }

  function renderHero(company, scores) {
    const latest = latestQuarter(company);
    elements.heroCompany.textContent = `${company.name} (${company.ticker})`;
    elements.heroSummary.textContent = buildSummary(company, scores);
    elements.heroDecision.textContent = getDecisionLabel(scores.totalScore);
    elements.heroScore.textContent = `${scores.totalScore.toFixed(0)} / 100`;
    elements.heroQuarter.textContent = latest.quarter;
    elements.watchlistToggle.textContent = isWatched(company.id) ? "Remove from watchlist" : "Add to watchlist";
    elements.watchlistToggle.classList.toggle("active", isWatched(company.id));
    elements.watchlistToggle.setAttribute("aria-pressed", String(isWatched(company.id)));
  }

  function toggleWatchlist(companyId) {
    if (isWatched(companyId)) {
      state.watchlist = state.watchlist.filter((id) => id !== companyId);
    } else {
      state.watchlist = [...state.watchlist, companyId];
    }

    persistWatchlist();

    if (state.showWatchlistOnly) {
      ensureValidSelection();
      syncMetricSelection();
    }

    render();
  }

  function rebalanceWeights(changedKey, changedValue) {
    const otherKeys = Object.keys(state.weights).filter((key) => key !== changedKey);
    const remainder = 100 - changedValue;
    const otherTotal = otherKeys.reduce((sum, key) => sum + state.weights[key], 0) || 1;

    state.weights[changedKey] = changedValue;
    otherKeys.forEach((key) => {
      state.weights[key] = Math.round((state.weights[key] / otherTotal) * remainder);
    });

    const total = Object.values(state.weights).reduce((sum, value) => sum + value, 0);
    const delta = 100 - total;
    state.weights[otherKeys[0]] += delta;
  }

  function updateWeightLabels() {
    elements.growthValue.textContent = `${state.weights.growth}%`;
    elements.profitabilityValue.textContent = `${state.weights.profitability}%`;
    elements.predictabilityValue.textContent = `${state.weights.predictability}%`;
    elements.growthWeight.value = state.weights.growth;
    elements.profitabilityWeight.value = state.weights.profitability;
    elements.predictabilityWeight.value = state.weights.predictability;
  }

  function attachEvents() {
    elements.tickerSearch.addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderSearchResults();
    });

    elements.watchlistFilter.addEventListener("click", () => {
      state.showWatchlistOnly = !state.showWatchlistOnly;
      ensureValidSelection();
      syncMetricSelection();
      render();
    });

    elements.watchlistToggle.addEventListener("click", () => {
      toggleWatchlist(state.selectedCompanyId);
    });

    elements.metricSelect.addEventListener("change", (event) => {
      state.selectedMetric = event.target.value;
      render();
    });

    elements.growthWeight.addEventListener("input", (event) => {
      rebalanceWeights("growth", Number(event.target.value));
      updateWeightLabels();
      render();
    });

    elements.profitabilityWeight.addEventListener("input", (event) => {
      rebalanceWeights("profitability", Number(event.target.value));
      updateWeightLabels();
      render();
    });

    elements.predictabilityWeight.addEventListener("input", (event) => {
      rebalanceWeights("predictability", Number(event.target.value));
      updateWeightLabels();
      render();
    });
  }

  function render() {
    ensureValidSelection();
    const company = getCompanyById(state.selectedCompanyId);
    renderSearchResults();
    if (!company) {
      renderCompanyList();
      return;
    }
    const scores = computeScores(company);
    renderCompanyList();
    renderMetricSelect(company);
    renderHero(company, scores);
    renderSnapshot(company);
    renderChart(company);
    renderForecast(company);
    renderScoreBreakdown(company, scores);
    renderHistory(company);
  }

  function initialize() {
    state.watchlist = loadWatchlist();
    syncMetricSelection();
    updateWeightLabels();
    attachEvents();
    render();
  }

  initialize();
})();
