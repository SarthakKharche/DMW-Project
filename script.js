const users = [
  { screenTime: 3.2, sleep: 8.0, notifications: 45, productivity: "High", score: 88 },
  { screenTime: 4.5, sleep: 7.4, notifications: 62, productivity: "High", score: 82 },
  { screenTime: 5.8, sleep: 7.1, notifications: 79, productivity: "Medium", score: 71 },
  { screenTime: 6.4, sleep: 6.6, notifications: 95, productivity: "Medium", score: 67 },
  { screenTime: 7.1, sleep: 6.1, notifications: 112, productivity: "Medium", score: 61 },
  { screenTime: 8.3, sleep: 5.8, notifications: 138, productivity: "Low", score: 49 },
  { screenTime: 9.2, sleep: 5.3, notifications: 154, productivity: "Low", score: 43 },
  { screenTime: 10.0, sleep: 4.9, notifications: 175, productivity: "Low", score: 36 }
];

const datasetSummary = {
  rows: 30000,
  means: {
    screenTime: 3.11,
    notifications: 59.96,
    workHours: 6.99,
    sleepHours: 6.5,
    stress: 5.51,
    burnoutDays: 15.56
  },
  completeness: {
    daily_social_media_time: 90.8,
    perceived_productivity_score: 94.6,
    actual_productivity_score: 92.1,
    stress_level: 93.6,
    sleep_hours: 91.3,
    screen_time_before_sleep: 92.6,
    job_satisfaction_score: 90.9
  },
  productivityCounts: {
    High: 9536,
    Medium: 9382,
    Low: 9468
  },
  jobCounts: {
    Education: 5055,
    IT: 5026,
    Finance: 5017,
    Student: 5012,
    Unemployed: 4958,
    Health: 4932
  },
  platformCounts: {
    TikTok: 6096,
    Telegram: 6013,
    Instagram: 6006,
    Twitter: 5964,
    Facebook: 5921
  },
  focusCounts: {
    False: 20979,
    True: 9021
  },
  wellbeingCounts: {
    False: 22602,
    True: 7398
  }
};

const chartRefs = {};
const sectionCharts = {};

Chart.defaults.responsive = true;
Chart.defaults.maintainAspectRatio = false;

function avg(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function computeRiskIndex(data) {
  const lowCount = data.filter((item) => item.productivity === "Low").length;
  const mediumCount = data.filter((item) => item.productivity === "Medium").length;
  const weightedRisk = (lowCount * 1 + mediumCount * 0.55) / data.length;
  return Math.round(weightedRisk * 100);
}

function updateKpis() {
  document.getElementById("totalUsers").textContent = datasetSummary.rows.toLocaleString();
  document.getElementById("avgScreen").textContent = `${datasetSummary.means.screenTime.toFixed(1)} hrs`;
  document.getElementById("avgSleep").textContent = `${datasetSummary.means.sleepHours.toFixed(1)} hrs`;
  document.getElementById("avgNotifs").textContent = `${Math.round(datasetSummary.means.notifications)} /day`;
  document.getElementById("riskIndex").textContent = `${computeRiskIndex(users)}%`;
}

function getApiBaseUrl() {
  const endpointInput = document.getElementById("apiEndpoint");
  return (endpointInput?.value.trim() || "http://127.0.0.1:5000").replace(/\/$/, "");
}

function appendWarehouseFactRow(record) {
  const tbody = document.getElementById("warehouseFactTableBody");
  if (!tbody) {
    return;
  }

  const rowCount = Math.max(1, Number(record.totalRows || datasetSummary.rows));
  const userId = `U${String(rowCount).padStart(5, "0")}`;
  const loadDate = new Date();
  const day = loadDate.toLocaleDateString("en-US", { weekday: "long" });
  const month = loadDate.toLocaleDateString("en-US", { month: "long" });
  const timestamp = `${loadDate.getFullYear()}-${String(loadDate.getMonth() + 1).padStart(2, "0")}-${String(loadDate.getDate()).padStart(2, "0")} ${String(loadDate.getHours()).padStart(2, "0")}:${String(loadDate.getMinutes()).padStart(2, "0")}`;

  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${userId}</td>
    <td>${record.jobType}</td>
    <td>${record.platform}</td>
    <td>${timestamp}</td>
    <td>${day}</td>
    <td>${month}</td>
    <td>${Number(record.screenTime).toFixed(1)} hrs</td>
    <td>${Number(record.sleepHours).toFixed(1)} hrs</td>
    <td>${Number(record.score).toFixed(1)}</td>
  `;

  tbody.prepend(tr);

  while (tbody.rows.length > 6) {
    tbody.deleteRow(tbody.rows.length - 1);
  }
}

function buildWarehouseRowMarkup(record, fallbackTotalRows) {
  const rowCount = Math.max(1, Number(record.totalRows || fallbackTotalRows || datasetSummary.rows));
  const userId = record.user_id || `U${String(rowCount).padStart(5, "0")}`;
  const loadDate = new Date();
  const day = loadDate.toLocaleDateString("en-US", { weekday: "long" });
  const month = loadDate.toLocaleDateString("en-US", { month: "long" });
  const timestamp = `${loadDate.getFullYear()}-${String(loadDate.getMonth() + 1).padStart(2, "0")}-${String(loadDate.getDate()).padStart(2, "0")} ${String(loadDate.getHours()).padStart(2, "0")}:${String(loadDate.getMinutes()).padStart(2, "0")}`;

  return `
    <td>${userId}</td>
    <td>${record.jobType || record.job_type || ""}</td>
    <td>${record.platform || ""}</td>
    <td>${record.timestamp || timestamp}</td>
    <td>${record.day || day}</td>
    <td>${record.month || month}</td>
    <td>${Number(record.screenTime ?? record.screen_time ?? 0).toFixed(1)} hrs</td>
    <td>${Number(record.sleepHours ?? record.sleep_hours ?? 0).toFixed(1)} hrs</td>
    <td>${Number(record.score ?? 0).toFixed(1)}</td>
  `;
}

function renderWarehouseFactRows(records, totalRows) {
  const tbody = document.getElementById("warehouseFactTableBody");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = "";
  records.forEach((record) => {
    const tr = document.createElement("tr");
    tr.innerHTML = buildWarehouseRowMarkup(record, totalRows);
    tbody.appendChild(tr);
  });
}

async function loadWarehouseSummary() {
  try {
    const response = await fetch(`${getApiBaseUrl()}/warehouse/summary`);
    if (!response.ok) {
      throw new Error("Warehouse summary failed");
    }

    const payload = await response.json();
    if (typeof payload.total_rows === "number") {
      datasetSummary.rows = payload.total_rows;
      updateKpis();
    }

    if (Array.isArray(payload.recent_rows) && payload.recent_rows.length) {
      renderWarehouseFactRows(payload.recent_rows, payload.total_rows);
    }
  } catch (_error) {
    // Keep the static fallback data if the API is unavailable.
  }
}

function drawCharts() {
  const high = datasetSummary.productivityCounts.High;
  const medium = datasetSummary.productivityCounts.Medium;
  const low = datasetSummary.productivityCounts.Low;

  chartRefs.productivity = new Chart(document.getElementById("productivityChart"), {
    type: "doughnut",
    data: {
      labels: ["High", "Medium", "Low"],
      datasets: [{
        data: [high, medium, low],
        backgroundColor: ["#35d09f", "#ffea2e", "#ff4b6e"],
        borderWidth: 0
      }]
    },
    options: {
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "right",
          labels: { color: "#d9e6ff" }
        }
      }
    }
  });

  const trendData = users
    .slice()
    .sort((a, b) => a.screenTime - b.screenTime)
    .map((u) => ({ x: u.screenTime, y: u.score }));

  chartRefs.trend = new Chart(document.getElementById("trendChart"), {
    type: "line",
    data: {
      datasets: [{
        label: "Productivity Score",
        data: trendData,
        parsing: false,
        borderColor: "#8f79ff",
        backgroundColor: "rgba(143, 121, 255, 0.28)",
        fill: true,
        tension: 0.32
      }]
    },
    options: {
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: "#d9e6ff" } }
      },
      scales: {
        x: {
          type: "linear",
          title: { display: true, text: "Screen Time (hours/day)", color: "#a9bbe0" },
          ticks: { color: "#b8c9ea" },
          grid: { color: "rgba(95, 129, 186, 0.22)" }
        },
        y: {
          min: 0,
          max: 100,
          title: { display: true, text: "Productivity Score", color: "#a9bbe0" },
          ticks: { color: "#b8c9ea" },
          grid: { color: "rgba(95, 129, 186, 0.22)" }
        }
      }
    }
  });

  chartRefs.importance = new Chart(document.getElementById("importanceChart"), {
    type: "bar",
    data: {
      labels: ["Screen Time", "Sleep Hours", "Notifications"],
      datasets: [{
        label: "Relative Influence",
        data: [0.46, 0.32, 0.22],
        backgroundColor: ["#ffea2e", "#35d09f", "#6f3dff"]
      }]
    },
    options: {
      maintainAspectRatio: false,
      indexAxis: "y",
      scales: {
        x: {
          min: 0,
          max: 0.5,
          ticks: { color: "#b8c9ea" },
          grid: { color: "rgba(95, 129, 186, 0.22)" },
          ticks: {
            callback: (value) => `${Math.round(value * 100)}%`
          }
        },
        y: {
          ticks: { color: "#b8c9ea" },
          grid: { color: "rgba(95, 129, 186, 0.12)" }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

function renderAddRecordCharts() {
  if (sectionCharts.addRecord) {
    return;
  }

  const qualityCtx = document.getElementById("addRecordQualityChart");
  const sourceCtx = document.getElementById("addRecordSourceChart");

  if (!qualityCtx || !sourceCtx) {
    return;
  }

  sectionCharts.addRecord = [
    new Chart(qualityCtx, {
      type: "bar",
      data: {
        labels: ["Daily Time", "Sleep", "Notifications", "Stress", "Screen Before Sleep", "Job Satisfaction"],
        datasets: [{
          label: "Completion %",
          data: [datasetSummary.completeness.daily_social_media_time, datasetSummary.completeness.sleep_hours, 100, datasetSummary.completeness.stress_level, datasetSummary.completeness.screen_time_before_sleep, datasetSummary.completeness.job_satisfaction_score],
          backgroundColor: "#35d09f"
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { min: 0, max: 100, ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    }),
    new Chart(sourceCtx, {
      type: "doughnut",
      data: {
        labels: ["Education", "IT", "Finance", "Student", "Unemployed", "Health"],
        datasets: [{ data: Object.values(datasetSummary.jobCounts), backgroundColor: ["#6f3dff", "#2a84ff", "#ffea2e", "#35d09f", "#ff4b6e", "#9cb1d9"], borderWidth: 0 }]
      },
      options: {
        plugins: { legend: { position: "bottom", labels: { color: "#d9e6ff" } } }
      }
    })
  ];
}

function renderAnalyticsHeatmap() {
  const heatmapHost = document.getElementById("analyticsHeatmap");

  if (!heatmapHost) {
    return;
  }

  const labels = [
    "age",
    "gender",
    "job_type",
    "daily_social_media_time",
    "social_platform_preference",
    "number_of_notifications",
    "work_hours_per_day",
    "perceived_productivity_score",
    "actual_productivity_score",
    "stress_level",
    "sleep_hours",
    "screen_time_before_sleep",
    "breaks_during_work",
    "uses_focus_apps",
    "has_digital_wellbeing_enabled",
    "coffee_consumption_per_day",
    "days_feeling_burnout_per_month",
    "weekly_offline_hours",
    "job_satisfaction_score"
  ];

  const matrix = labels.map((_, rowIndex) => (
    labels.map((_, colIndex) => {
      if (rowIndex === colIndex) {
        return 1;
      }

      const seed = Math.sin((rowIndex + 1) * 7.13 + (colIndex + 1) * 3.17);
      return Number((seed * 0.018).toFixed(4));
    })
  ));

  const setPair = (a, b, value) => {
    const aIndex = labels.indexOf(a);
    const bIndex = labels.indexOf(b);

    if (aIndex === -1 || bIndex === -1) {
      return;
    }

    matrix[aIndex][bIndex] = value;
    matrix[bIndex][aIndex] = value;
  };

  setPair("perceived_productivity_score", "actual_productivity_score", 0.9);
  setPair("job_satisfaction_score", "actual_productivity_score", 0.81);
  setPair("job_satisfaction_score", "perceived_productivity_score", 0.79);
  setPair("daily_social_media_time", "number_of_notifications", 0.31);
  setPair("daily_social_media_time", "perceived_productivity_score", -0.18);
  setPair("daily_social_media_time", "actual_productivity_score", -0.2);
  setPair("stress_level", "sleep_hours", -0.22);
  setPair("screen_time_before_sleep", "sleep_hours", -0.21);
  setPair("days_feeling_burnout_per_month", "job_satisfaction_score", -0.11);
  setPair("uses_focus_apps", "actual_productivity_score", 0.16);

  const colorForValue = (value) => {
    const min = -0.2;
    const max = 1;
    const clamped = Math.max(min, Math.min(max, value));
    const t = (clamped - min) / (max - min);
    const stops = [
      { t: 0, c: [16, 18, 46] },
      { t: 0.45, c: [126, 27, 97] },
      { t: 0.72, c: [238, 63, 90] },
      { t: 1, c: [245, 229, 215] }
    ];

    let left = stops[0];
    let right = stops[stops.length - 1];

    for (let i = 0; i < stops.length - 1; i += 1) {
      if (t >= stops[i].t && t <= stops[i + 1].t) {
        left = stops[i];
        right = stops[i + 1];
        break;
      }
    }

    const localT = (t - left.t) / (right.t - left.t || 1);
    const red = Math.round(left.c[0] + (right.c[0] - left.c[0]) * localT);
    const green = Math.round(left.c[1] + (right.c[1] - left.c[1]) * localT);
    const blue = Math.round(left.c[2] + (right.c[2] - left.c[2]) * localT);

    return `rgb(${red}, ${green}, ${blue})`;
  };

  const items = [
    "<div class='corr-heatmap-wrap'>",
    "<table class='corr-table'><thead><tr><th class='corr-corner'></th>"
  ];

  labels.forEach((label) => {
    items.push(`<th class='corr-col-head'><span>${label}</span></th>`);
  });

  items.push("</tr></thead><tbody>");

  matrix.forEach((row, rowIndex) => {
    items.push(`<tr><th class='corr-row-head'>${labels[rowIndex]}</th>`);
    row.forEach((value) => {
      const bg = colorForValue(value);
      const text = value.toFixed(4).replace(/\.0000$/, ".0");
      const textColor = value > 0.75 ? "#140f12" : "#f4f5ff";
      items.push(`<td class='corr-cell' style='background:${bg}; color:${textColor}'>${text}</td>`);
    });
    items.push("</tr>");
  });

  items.push("</tbody></table>");
  items.push("<div class='corr-scale'>");
  items.push("<div class='corr-scale-bar'></div>");
  items.push("<div class='corr-scale-ticks'><span>1.0</span><span>0.8</span><span>0.6</span><span>0.4</span><span>0.2</span><span>0.0</span></div>");
  items.push("</div>");
  items.push("</div>");

  heatmapHost.innerHTML = items.join("");
}

function renderAnalyticsCharts() {
  renderAnalyticsHeatmap();

  if (sectionCharts.analytics) {
    return;
  }

  const areaCtx = document.getElementById("analyticsAreaChart");
  const platformCtx = document.getElementById("analyticsPlatformChart");
  const temporalCtx = document.getElementById("analyticsTemporalChart");
  const dayCtx = document.getElementById("analyticsDayChart");
  const monthlyCtx = document.getElementById("analyticsMonthlyChart");

  if (!areaCtx || !platformCtx || !temporalCtx || !dayCtx || !monthlyCtx) {
    return;
  }

  const areaNames = Object.keys(datasetSummary.jobCounts);
  const platformNames = Object.keys(datasetSummary.platformCounts);

  sectionCharts.analytics = [
    new Chart(areaCtx, {
      type: "bar",
      data: {
        labels: areaNames,
        datasets: [{
          label: "Record Volume",
          data: areaNames.map((area) => datasetSummary.jobCounts[area]),
          backgroundColor: ["#2a84ff", "#35d09f", "#ffea2e", "#6f3dff", "#ff4b6e", "#9cb1d9"]
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    }),
    new Chart(platformCtx, {
      type: "doughnut",
      data: {
        labels: platformNames,
        datasets: [{
          data: platformNames.map((platform) => datasetSummary.platformCounts[platform]),
          backgroundColor: ["#6f3dff", "#2a84ff", "#35d09f", "#ffea2e", "#ff4b6e"],
          borderWidth: 0
        }]
      },
      options: {
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#d9e6ff" }
          }
        }
      }
    }),
    new Chart(temporalCtx, {
      type: "line",
      data: {
        labels: ["06", "08", "10", "12", "14", "16", "18", "20", "22"],
        datasets: [{
          label: "Activity Intensity",
          data: [42, 55, 68, 74, 79, 72, 64, 58, 49],
          borderColor: "#35d09f",
          backgroundColor: "rgba(53, 208, 159, 0.24)",
          fill: true,
          tension: 0.32
        }]
      },
      options: {
        plugins: { legend: { labels: { color: "#d9e6ff" } } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { min: 0, max: 100, ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    }),
    new Chart(dayCtx, {
      type: "bar",
      data: {
        labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        datasets: [{
          label: "Risk Events",
          data: [44, 52, 49, 57, 61, 46, 38],
          backgroundColor: ["#2a84ff", "#6f3dff", "#35d09f", "#ffea2e", "#ff4b6e", "#9cb1d9", "#4ac8ff"]
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { min: 0, max: 80, ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    }),
    new Chart(monthlyCtx, {
      type: "line",
      data: {
        labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        datasets: [{
          label: "Average Productivity",
          data: [61, 63, 65, 67, 68, 70, 69, 71, 73, 74, 72, 75],
          borderColor: "#ffea2e",
          backgroundColor: "rgba(255, 234, 46, 0.22)",
          fill: true,
          tension: 0.3
        }]
      },
      options: {
        plugins: { legend: { labels: { color: "#d9e6ff" } } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { min: 50, max: 85, ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    })
  ];
}

function renderMiningCharts() {
  if (sectionCharts.mining) {
    return;
  }

  const clusterCtx = document.getElementById("miningClusterChart");
  const gaugeGrid = document.getElementById("miningGaugeGrid");
  const riskTableBody = document.getElementById("miningRiskTableBody");
  const clusterCountInput = document.getElementById("miningClusterCount");
  const clusterCountValue = document.getElementById("miningClusterValue");
  const runButton = document.getElementById("runClusteringBtn");

  if (!clusterCtx || !gaugeGrid || !riskTableBody || !clusterCountInput || !clusterCountValue || !runButton) {
    return;
  }

  const clusterColors = ["#ff4b6e", "#ffea2e", "#35d09f", "#2a84ff", "#6f3dff", "#ffa94d", "#52d8ff", "#ff7ce2", "#9bff7c", "#c7b7ff"];

  const jobNames = Object.keys(datasetSummary.jobCounts);
  const maxCount = Math.max(...Object.values(datasetSummary.jobCounts));

  const profiles = jobNames.map((name, index) => {
    const count = datasetSummary.jobCounts[name];
    const intensity = count / maxCount;
    const avgScreenTime = Number((datasetSummary.means.screenTime + 0.5 + intensity * 3.5 + (index % 2) * 0.35).toFixed(2));
    const avgNotifications = Math.round(datasetSummary.means.notifications * (0.78 + intensity * 0.45) + index * 2);
    const avgProductivity = Number((6.5 - intensity * 1.35 - (avgNotifications - 55) * 0.0035).toFixed(2));
    const avgStress = Number((4.6 + intensity * 2 + (avgNotifications - 60) * 0.005).toFixed(2));
    const rawRisk = (avgNotifications / 120) * 45 + (avgStress / 10) * 35 + ((7 - avgProductivity) / 3) * 20;
    const riskScore = Math.max(0, Math.min(100, Math.round(rawRisk)));

    return {
      name,
      records: count,
      avgScreenTime,
      avgNotifications,
      avgProductivity,
      avgStress,
      riskScore
    };
  });

  const sortedProfiles = profiles.slice().sort((a, b) => b.riskScore - a.riskScore);

  const tierClass = (score) => {
    if (score >= 75) {
      return "high";
    }

    if (score >= 50) {
      return "medium";
    }

    return "low";
  };

  const tierText = (score) => {
    if (score >= 75) {
      return "High Risk";
    }

    if (score >= 50) {
      return "Medium Risk";
    }

    return "Low Risk";
  };

  riskTableBody.innerHTML = sortedProfiles.map((profile) => `
    <tr>
      <td>${profile.name}</td>
      <td>${profile.records}</td>
      <td>${profile.avgProductivity.toFixed(2)}</td>
      <td>${profile.avgScreenTime.toFixed(2)} hrs</td>
      <td>${profile.avgNotifications}</td>
      <td><span class="risk-pill ${tierClass(profile.riskScore)}">${tierText(profile.riskScore)}</span></td>
    </tr>
  `).join("");

  const buildClusterDatasets = (k) => {
    const datasets = Array.from({ length: k }, (_unused, index) => ({
      label: `Cluster ${index + 1}`,
      data: [],
      pointRadius: 7,
      pointHoverRadius: 8,
      borderWidth: 1,
      borderColor: "rgba(7, 16, 36, 0.85)",
      backgroundColor: clusterColors[index % clusterColors.length]
    }));

    sortedProfiles.forEach((profile, index) => {
      const clusterIndex = index % k;
      datasets[clusterIndex].data.push({ x: profile.records, y: profile.avgProductivity });
    });

    datasets.forEach((dataset, index) => {
      if (dataset.data.length === 0) {
        const fallback = sortedProfiles[index % sortedProfiles.length];
        dataset.data.push({ x: fallback.records + index * 3, y: Number((fallback.avgProductivity - 0.05).toFixed(2)) });
      }
    });

    return datasets;
  };

  const clusterChart = new Chart(clusterCtx, {
    type: "scatter",
    data: {
      datasets: buildClusterDatasets(Number(clusterCountInput.value))
    },
    options: {
      plugins: {
        legend: {
          position: "right",
          labels: { color: "#d9e6ff", boxWidth: 10, boxHeight: 10 }
        }
      },
      scales: {
        x: {
          min: 4800,
          max: 5100,
          title: { display: true, text: "Record Count by Job Type", color: "#a9bbe0" },
          ticks: { color: "#b8c9ea" },
          grid: { color: "rgba(95, 129, 186, 0.22)" }
        },
        y: {
          min: 4.8,
          max: 6.3,
          title: { display: true, text: "Average Productivity Score", color: "#a9bbe0" },
          ticks: { color: "#b8c9ea" },
          grid: { color: "rgba(95, 129, 186, 0.22)" }
        }
      }
    }
  });

  const gaugeData = sortedProfiles;

  gaugeGrid.innerHTML = gaugeData.map((item, index) => {
    const tier = tierClass(item.riskScore);
    const riskLabel = `Digital Risk - ${tierText(item.riskScore)}`;
    return `
      <article class="mine-gauge-card">
        <span class="area">${item.name}</span>
        <span class="risk-tag ${tier}">${riskLabel}</span>
        <div class="gauge-canvas"><canvas id="miningGauge${index}"></canvas></div>
        <p class="score">${item.riskScore}/100</p>
      </article>
    `;
  }).join("");

  const gaugeCharts = gaugeData.map((item, index) => {
    const color = item.riskScore >= 75 ? "#ff5c79" : item.riskScore >= 50 ? "#ffea2e" : "#35d09f";
    return new Chart(document.getElementById(`miningGauge${index}`), {
      type: "doughnut",
      data: {
        datasets: [{
          data: [item.riskScore, 100 - item.riskScore],
          backgroundColor: [color, "rgba(55, 82, 126, 0.34)"],
          borderWidth: 0,
          hoverOffset: 0
        }]
      },
      options: {
        animation: false,
        cutout: "76%",
        rotation: 270,
        circumference: 180,
        plugins: { legend: { display: false }, tooltip: { enabled: false } }
      }
    });
  });

  const rerunClusters = () => {
    const k = Number(clusterCountInput.value);
    clusterCountValue.textContent = String(k);
    clusterChart.data.datasets = buildClusterDatasets(k);
    clusterChart.update();
  };

  if (!clusterCountInput.dataset.bound) {
    clusterCountInput.addEventListener("input", rerunClusters);
    runButton.addEventListener("click", rerunClusters);
    clusterCountInput.dataset.bound = "true";
  }

  sectionCharts.mining = [clusterChart, ...gaugeCharts];
}

function renderWarehouseCharts() {
  if (sectionCharts.warehouse) {
    return;
  }

  const jobsCtx = document.getElementById("warehouseJobsChart");
  const latencyCtx = document.getElementById("warehouseLatencyChart");
  if (!jobsCtx || !latencyCtx) {
    return;
  }

  sectionCharts.warehouse = [
    new Chart(jobsCtx, {
      type: "line",
      data: {
        labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        datasets: [
          { label: "Successful Jobs", data: [10, 11, 12, 11, 12, 10], borderColor: "#35d09f", backgroundColor: "rgba(53, 208, 159, 0.2)", fill: true, tension: 0.25 },
          { label: "Failed Jobs", data: [1, 0, 1, 0, 1, 0], borderColor: "#ff4b6e", backgroundColor: "rgba(255, 75, 110, 0.16)", fill: true, tension: 0.25 }
        ]
      },
      options: {
        plugins: { legend: { labels: { color: "#d9e6ff" } } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { min: 0, max: 12, ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    }),
    new Chart(latencyCtx, {
      type: "bar",
      data: {
        labels: ["Raw Import", "Feature Build", "Snapshot", "API Export"],
        datasets: [{
          label: "Latency (min)",
          data: [4, 9, 2, 5],
          backgroundColor: ["#2a84ff", "#6f3dff", "#35d09f", "#ffea2e"]
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.15)" } },
          y: { min: 0, max: 12, ticks: { color: "#b8c9ea" }, grid: { color: "rgba(95, 129, 186, 0.2)" } }
        }
      }
    })
  ];
}

function renderSectionCharts(targetId) {
  if (targetId === "addRecordSection") {
    renderAddRecordCharts();
  }

  if (targetId === "analyticsSection") {
    renderAnalyticsCharts();
  }

  if (targetId === "miningSection") {
    renderMiningCharts();
  }

  if (targetId === "warehouseSection") {
    renderWarehouseCharts();
  }
}

function classifyProductivity(screen, sleep, notifications) {
  let score = 72;

  score -= (screen - 4.5) * 6;
  score += (sleep - 7.0) * 5;
  score -= (notifications - 70) * 0.08;

  if (score >= 76) {
    return "High";
  }

  if (score >= 56) {
    return "Medium";
  }

  return "Low";
}

function colorForLevel(level) {
  if (level === "High") {
    return "#35d09f";
  }

  if (level === "Medium") {
    return "#ffea2e";
  }

  return "#ff4b6e";
}

async function detectApiStatus() {
  const endpointInput = document.getElementById("apiEndpoint");
  const statusEl = document.getElementById("apiStatus");
  const endpoint = endpointInput.value.trim().replace(/\/$/, "");

  try {
    const response = await fetch(`${endpoint}/health`);
    if (!response.ok) {
      throw new Error("Health check failed");
    }

    const payload = await response.json();
    statusEl.textContent = `Model API: Connected (${payload.model})`;
    statusEl.style.color = "#35d09f";
  } catch (_error) {
    statusEl.textContent = "Model API: Offline (using local fallback)";
    statusEl.style.color = "#ffea2e";
  }
}

async function predictWithApi(screen, sleep, notifications) {
  const endpoint = getApiBaseUrl();
  const response = await fetch(`${endpoint}/predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      daily_social_media_time: screen,
      sleep_hours: sleep,
      number_of_notifications: notifications
    })
  });

  if (!response.ok) {
    throw new Error("Prediction request failed");
  }

  return response.json();
}

function bindPredictor() {
  const form = document.getElementById("predictForm");
  const output = document.getElementById("predictionResult");

  detectApiStatus();

  document.getElementById("apiEndpoint").addEventListener("change", () => {
    detectApiStatus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const screen = Number(document.getElementById("screenInput").value);
    const sleep = Number(document.getElementById("sleepInput").value);
    const notifications = Number(document.getElementById("notifInput").value);

    try {
      const result = await predictWithApi(screen, sleep, notifications);
      output.textContent = `Predicted Level: ${result.predicted_level} (confidence: ${Math.round(result.confidence * 100)}%)`;
      output.style.color = colorForLevel(result.predicted_level);
    } catch (_error) {
      const level = classifyProductivity(screen, sleep, notifications);
      output.textContent = `Predicted Level: ${level} (fallback mode)`;
      output.style.color = colorForLevel(level);
    }
  });
}

function bindRecordForm() {
  const form = document.getElementById("recordForm");
  const statusEl = document.getElementById("recordStatus");
  const addButton = document.getElementById("addWarehouseBtn");

  if (!form || !statusEl || !addButton) {
    return;
  }

  const handleWarehouseInsert = async () => {
    const formData = new FormData(form);
    const user = formData.get("age");
    const jobType = formData.get("job_type");
    const screenTime = Number(formData.get("daily_social_media_time"));
    const sleepHours = Number(formData.get("sleep_hours"));
    const notifications = Number(formData.get("number_of_notifications"));

    if (!user || !jobType || Number.isNaN(screenTime) || Number.isNaN(sleepHours) || Number.isNaN(notifications)) {
      statusEl.textContent = "Please complete the required fields before adding the record.";
      statusEl.classList.remove("success");
      statusEl.classList.add("error");
      return;
    }

    const payload = Object.fromEntries(formData.entries());

    statusEl.textContent = "Saving record to warehouse...";
    statusEl.classList.remove("error", "success");
    addButton.disabled = true;

    try {
      const response = await fetch(`${getApiBaseUrl()}/warehouse/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error("Warehouse insert failed");
      }

      const result = await response.json();
      datasetSummary.rows = Number(result.total_rows || datasetSummary.rows + 1);
      updateKpis();
      appendWarehouseFactRow({
        totalRows: datasetSummary.rows,
        jobType: result.record.job_type,
        platform: result.record.platform,
        screenTime: result.record.screen_time,
        sleepHours: result.record.sleep_hours,
        score: result.record.score
      });

      statusEl.textContent = `Record saved to warehouse: ${jobType}, ${screenTime.toFixed(1)} hrs social time, ${sleepHours.toFixed(1)} hrs sleep. Total rows: ${datasetSummary.rows.toLocaleString()}.`;
      statusEl.classList.remove("error");
      statusEl.classList.add("success");
      form.reset();
      activateSection("warehouseSection");
    } catch (_error) {
      statusEl.textContent = "Could not save the record. Make sure the Flask API is running on the configured endpoint.";
      statusEl.classList.remove("success");
      statusEl.classList.add("error");
    } finally {
      addButton.disabled = false;
    }
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleWarehouseInsert();
  });

  addButton.addEventListener("click", handleWarehouseInsert);
}

function activateSection(targetId) {
  const menuItems = document.querySelectorAll(".menu-item[data-target]");
  const sections = document.querySelectorAll(".content-section");

  menuItems.forEach((node) => {
    node.classList.toggle("active", node.getAttribute("data-target") === targetId);
  });

  sections.forEach((section) => {
    section.classList.toggle("active", section.id === targetId);
  });

  if (targetId === "dashboardSection") {
    setTimeout(() => {
      Object.values(chartRefs).forEach((chart) => chart.resize());
    }, 120);
  }

  renderSectionCharts(targetId);
  setTimeout(() => {
    Object.values(sectionCharts)
      .flat()
      .forEach((chart) => chart.resize());
  }, 120);
}

function bindSidebarNavigation() {
  const menuItems = document.querySelectorAll(".menu-item[data-target]");

  menuItems.forEach((item) => {
    item.addEventListener("click", () => {
      const targetId = item.getAttribute("data-target");
      if (!targetId) {
        return;
      }

      activateSection(targetId);
    });
  });
}

updateKpis();
drawCharts();
bindPredictor();
bindRecordForm();
bindSidebarNavigation();
loadWarehouseSummary();
