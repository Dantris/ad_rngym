const keyInput = document.getElementById('adminKey');
const toggleKeyBtn = document.getElementById('toggleKeyBtn');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const clearKeyBtn = document.getElementById('clearKeyBtn');
const refreshBtn = document.getElementById('refreshBtn');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const reasonFilter = document.getElementById('reasonFilter');
const reportList = document.getElementById('reportList');
const detailView = document.getElementById('detailView');
const errorBox = document.getElementById('errorBox');
const recentErrorsList = document.getElementById('recentErrorsList');

let reports = [];
let selectedReportId = null;
let adminKey = localStorage.getItem('fitpartner_admin_key') || '';
keyInput.value = adminKey;

function setError(message) {
  errorBox.textContent = message || '';
}

function formatDate(value) {
  return new Date(value).toLocaleString();
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function statusClass(status) {
  return status === 'OPEN'
    ? 'status-open'
    : status === 'REVIEWED'
      ? 'status-reviewed'
      : 'status-closed';
}

function formatEventLabel(eventType) {
  return String(eventType || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function api(path, options = {}) {
  if (!adminKey) {
    throw new Error('Enter the admin key first.');
  }

  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': adminKey,
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

function renderSummary(summary) {
  document.getElementById('openCount').textContent = summary.open;
  document.getElementById('reviewedCount').textContent = summary.reviewed;
  document.getElementById('closedCount').textContent = summary.closed;
  document.getElementById('totalCount').textContent = summary.total;
}

function renderOpsSummary(metrics) {
  document.getElementById('opsNewUsers7d').textContent = metrics.newUsers7d;
  document.getElementById('opsActivitiesCreated7d').textContent = metrics.activitiesCreated7d;
  document.getElementById('opsInterestsSent7d').textContent = metrics.interestsSent7d;
  document.getElementById('opsMatchesCreated7d').textContent = metrics.matchesCreated7d;
  document.getElementById('opsMessagesSent24h').textContent = metrics.messagesSent24h;
  document.getElementById('opsReviewsSubmitted7d').textContent = metrics.reviewsSubmitted7d;
  document.getElementById('opsOnboardingCompleted7d').textContent = metrics.onboardingCompleted7d;
  document.getElementById('opsPhotoUploads7d').textContent = metrics.photoUploads7d;
  document.getElementById('opsOpenReports').textContent = metrics.openReports;
  document.getElementById('opsBackendErrors24h').textContent = metrics.backendErrors24h;
}

function renderRecentErrors(items) {
  if (!items.length) {
    recentErrorsList.innerHTML = '<div class="empty">No recent backend errors or upload failures.</div>';
    return;
  }

  recentErrorsList.innerHTML = items.map((item) => {
    const metadata = item.metadata || {};
    const message = metadata.message || metadata.reason || 'No extra details captured.';
    const location = [metadata.method, metadata.path].filter(Boolean).join(' ');

    return `
      <div class="ops-error-item">
        <strong>${escapeHtml(formatEventLabel(item.eventType))}</strong>
        <div class="body">${escapeHtml(String(message))}</div>
        <span class="meta">${escapeHtml(location || 'Background event')} • ${formatDate(item.createdAt)}</span>
      </div>
    `;
  }).join('');
}

function reportCardTemplate(report) {
  const targetName = `${report.targetUser.firstName} ${report.targetUser.lastName}`;
  const reporterName = `${report.reporter.firstName} ${report.reporter.lastName}`;
  return `
    <div class="report-card ${report.id === selectedReportId ? 'active' : ''}" data-id="${report.id}">
      <div class="status-row">
        <span class="badge ${statusClass(report.status)}">${report.status}</span>
        <span class="badge reason">${report.reason.replaceAll('_', ' ')}</span>
      </div>
      <h3>${escapeHtml(targetName)}</h3>
      <div class="meta">Reported by ${escapeHtml(reporterName)} • ${escapeHtml(report.reporter.email)}</div>
      <div class="meta">${report.activity ? `${escapeHtml(report.activity.title)} • ` : ''}${formatDate(report.createdAt)}</div>
      <div class="body">${escapeHtml(report.details || 'No extra report details provided.')}</div>
    </div>
  `;
}

function renderReports() {
  if (!reports.length) {
    reportList.innerHTML = '<div class="empty">No reports matched the current filters.</div>';
    return;
  }

  reportList.innerHTML = reports.map(reportCardTemplate).join('');
  reportList.querySelectorAll('.report-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedReportId = card.dataset.id;
      renderReports();
      void loadReportDetail(selectedReportId);
    });
  });
}

function detailSection(title, content) {
  return `<div class="section"><h3>${title}</h3>${content}</div>`;
}

function renderDetail(payload) {
  const report = payload.report;
  const context = payload.context;
  const targetName = `${report.targetUser.firstName} ${report.targetUser.lastName}`;
  const reporterName = `${report.reporter.firstName} ${report.reporter.lastName}`;

  detailView.innerHTML = `
    ${detailSection(
      'Report Overview',
      `
        <div class="status-row" style="margin-bottom:12px">
          <span class="badge ${statusClass(report.status)}">${report.status}</span>
          <span class="badge reason">${report.reason.replaceAll('_', ' ')}</span>
        </div>
        <div class="kv"><span>Target</span><strong>${escapeHtml(targetName)} • ${escapeHtml(report.targetUser.email)}</strong></div>
        <div class="kv"><span>Reporter</span><strong>${escapeHtml(reporterName)} • ${escapeHtml(report.reporter.email)}</strong></div>
        <div class="kv"><span>Created</span><strong>${formatDate(report.createdAt)}</strong></div>
        <div class="kv"><span>Updated</span><strong>${formatDate(report.updatedAt)}</strong></div>
        <div class="body" style="margin-top:14px">${escapeHtml(report.details || 'No extra report details provided.')}</div>
      `,
    )}

    ${detailSection(
      'People & Session Context',
      `
        <div class="kv"><span>Target user</span><strong>${escapeHtml(targetName)}${report.targetUser.isVerified ? ' • verified' : ' • unverified'}</strong></div>
        <div class="kv"><span>Target area</span><strong>${escapeHtml([report.targetUser.city, report.targetUser.country].filter(Boolean).join(', ') || 'Unknown')}</strong></div>
        <div class="kv"><span>Account created</span><strong>${formatDate(report.targetUser.createdAt)}</strong></div>
        <div class="kv"><span>Activity</span><strong>${report.activity ? `${escapeHtml(report.activity.title)} • ${escapeHtml(report.activity.type)}` : 'No linked activity'}</strong></div>
        <div class="kv"><span>Starts</span><strong>${report.activity ? formatDate(report.activity.confirmedStartsAt || report.activity.startsAt) : '—'}</strong></div>
      `,
    )}

    ${detailSection(
      'Related Signals',
      `
        <div class="kv"><span>Other reports</span><strong>${context.otherReportsAboutTarget.length}</strong></div>
        <div class="kv"><span>Recent blocks</span><strong>${context.recentBlocks.length}</strong></div>
        <div class="body" style="margin-top:12px">
          ${context.otherReportsAboutTarget.length
            ? context.otherReportsAboutTarget
                .map((item) => `• ${escapeHtml(item.reason)} • ${escapeHtml(item.status)} • ${formatDate(item.createdAt)} • ${escapeHtml(item.reporter.email)}`)
                .join('<br />')
            : 'No other reports about this user yet.'}
        </div>
      `,
    )}

    ${detailSection(
      'Moderation Action',
      `
        <div class="detail-actions">
          <select id="statusSelect">
            <option value="OPEN" ${report.status === 'OPEN' ? 'selected' : ''}>OPEN</option>
            <option value="REVIEWED" ${report.status === 'REVIEWED' ? 'selected' : ''}>REVIEWED</option>
            <option value="CLOSED" ${report.status === 'CLOSED' ? 'selected' : ''}>CLOSED</option>
          </select>
          <button class="primary" id="saveStatusBtn">Save status</button>
        </div>
      `,
    )}
  `;

  document.getElementById('saveStatusBtn').addEventListener('click', async () => {
    const nextStatus = document.getElementById('statusSelect').value;
    try {
      setError('');
      await api(`/api/admin/reports/${report.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadReports();
      await loadReportDetail(report.id);
    } catch (error) {
      setError(error.message);
    }
  });
}

async function loadReportDetail(reportId) {
  try {
    setError('');
    const payload = await api(`/api/admin/reports/${reportId}`);
    renderDetail(payload);
  } catch (error) {
    detailView.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  }
}

async function loadReports() {
  try {
    setError('');
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set('q', searchInput.value.trim());
    if (statusFilter.value) params.set('status', statusFilter.value);
    if (reasonFilter.value) params.set('reason', reasonFilter.value);
    params.set('limit', '40');

    const [reportsPayload, opsPayload] = await Promise.all([
      api(`/api/admin/reports?${params.toString()}`),
      api('/api/admin/ops-summary'),
    ]);
    reports = reportsPayload.reports;
    renderSummary(reportsPayload.summary);
    renderOpsSummary(opsPayload.metrics);
    renderRecentErrors(opsPayload.recentErrors || []);
    if (!selectedReportId && reports[0]) {
      selectedReportId = reports[0].id;
    } else if (selectedReportId && !reports.find((report) => report.id === selectedReportId)) {
      selectedReportId = reports[0]?.id || null;
    }
    renderReports();

    if (selectedReportId) {
      await loadReportDetail(selectedReportId);
    } else {
      detailView.innerHTML = '<div class="empty">No report selected.</div>';
    }
  } catch (error) {
    reports = [];
    renderOpsSummary({
      newUsers7d: 0,
      activitiesCreated7d: 0,
      interestsSent7d: 0,
      matchesCreated7d: 0,
      messagesSent24h: 0,
      reviewsSubmitted7d: 0,
      onboardingCompleted7d: 0,
      photoUploads7d: 0,
      openReports: 0,
      backendErrors24h: 0,
    });
    renderRecentErrors([]);
    renderReports();
    detailView.innerHTML = '<div class="empty">Could not load reports.</div>';
    setError(error.message);
  }
}

toggleKeyBtn.addEventListener('click', () => {
  const hidden = keyInput.type === 'password';
  keyInput.type = hidden ? 'text' : 'password';
  toggleKeyBtn.textContent = hidden ? 'Hide' : 'Show';
});

saveKeyBtn.addEventListener('click', async () => {
  adminKey = keyInput.value.trim();
  localStorage.setItem('fitpartner_admin_key', adminKey);
  await loadReports();
});

clearKeyBtn.addEventListener('click', () => {
  adminKey = '';
  localStorage.removeItem('fitpartner_admin_key');
  keyInput.value = '';
  reports = [];
  selectedReportId = null;
  renderSummary({ open: 0, reviewed: 0, closed: 0, total: 0 });
  renderOpsSummary({
    newUsers7d: 0,
    activitiesCreated7d: 0,
    interestsSent7d: 0,
    matchesCreated7d: 0,
    messagesSent24h: 0,
    reviewsSubmitted7d: 0,
    onboardingCompleted7d: 0,
    photoUploads7d: 0,
    openReports: 0,
    backendErrors24h: 0,
  });
  renderRecentErrors([]);
  renderReports();
  detailView.innerHTML = '<div class="empty">Enter the admin key to load moderation data.</div>';
});

refreshBtn.addEventListener('click', () => void loadReports());
searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    void loadReports();
  }
});
statusFilter.addEventListener('change', () => void loadReports());
reasonFilter.addEventListener('change', () => void loadReports());

renderSummary({ open: 0, reviewed: 0, closed: 0, total: 0 });
renderReports();
if (adminKey) {
  void loadReports();
} else {
  detailView.innerHTML = '<div class="empty">Enter the admin key to load moderation data.</div>';
}
