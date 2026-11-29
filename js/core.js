/**
 * =====================================================================
 * js/core.js - ค่าตั้งค่ากลาง, State, API, Utilities, Lazy Loader & Preview
 * =====================================================================
 */

// ลิงก์หลังบ้าน Google Apps Script Web App
const API_URL = 'https://script.google.com/macros/s/AKfycbwFa0ZPgkEMxBBLBy1I-VUdSBnANQQ6zrWRXOGNDF5QGHh3aQCtPdg7F45K6X0oaxtzEA/exec';

// คีย์สำหรับแคชข้อมูลหน้าเว็บสาธารณะในเบราว์เซอร์ (เปิดเว็บครั้งต่อไปแสดงผลทันที)
const PUBLIC_CACHE_KEY = 'kmsc_public_cache_v1';

// ================= GLOBAL STATE =================
let publicActivities = [];
let publicCertificates = [];
let adminActivities = [];
let adminCertificates = [];
let contactSettings = { line: '', fb: '', note: '' };
let googleClientId = '';
let googleSettings = { clientId: '', adminEmails: '' };
let userToken = sessionStorage.getItem('kmsc_user_token') || '';
let currentUser = JSON.parse(sessionStorage.getItem('kmsc_user_profile') || 'null');
let isGoogleAdmin = sessionStorage.getItem('kmsc_user_is_admin') === '1';
let adminToken = sessionStorage.getItem('kmsc_admin_token') || '';
let adminUser = JSON.parse(sessionStorage.getItem('kmsc_admin_user') || 'null');

let currentActivityDetail = null;
let currentDetailViewMode = 'list';
let isCurrentActivityGalleryOnly = false;
let currentActivitySubfolders = [];
let currentActivityTotalCerts = 0;
let currentActivityDuplicateNames = new Set();
let currentDetailLevelFilter = 'all';
let detailVisibleCount = 24;

let currentPreviewCertId = '';
let currentPreviewList = [];
let currentPreviewIsAdmin = false;

let lastMyPortfolioCerts = [];
let myPortfolioViewMode = 'list';
let pendingAvatarData = null;

let uploadQueue = [];
let selectedCertIds = new Set();
let lastRenderedAdminCerts = [];
let saveActOrderTimer = null;
let hasGeminiKey = false;
let isAiScanning = false;
let aiScanAborted = false;
let aiSessionHints = [];

const THAI_MONTHS = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

const DEFAULT_ORGANIZERS = [
    'สภานักเรียน',
    'งานกิจการนักเรียน',
    'โรงเรียนคำม่วง',
    'กลุ่มสาระฯ วิทยาศาสตร์และเทคโนโลยี',
    'กลุ่มสาระฯ คณิตศาสตร์',
    'กลุ่มสาระฯ ภาษาไทย',
    'กลุ่มสาระฯ ภาษาต่างประเทศ',
    'กลุ่มสาระฯ สังคมศึกษาฯ',
    'กลุ่มสาระฯ ศิลปะ',
    'กลุ่มสาระฯ สุขศึกษาและพลศึกษา',
    'กลุ่มสาระฯ การงานอาชีพ',
    'งานห้องสมุด',
    'ฝ่ายงานพยาบาลและอนามัย',
    'สพม.กาฬสินธุ์'
];

// ================= LAZY MODULE LOADER =================
const _loadedScriptPromises = {};

function loadScriptOnce(src) {
    if (_loadedScriptPromises[src]) return _loadedScriptPromises[src];
    _loadedScriptPromises[src] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = () => {
            delete _loadedScriptPromises[src];
            reject(new Error(`ไม่สามารถโหลดโมดูล ${src} ได้`));
        };
        document.body.appendChild(s);
    });
    return _loadedScriptPromises[src];
}

async function ensureAdminModuleLoaded() {
    await loadScriptOnce('js/admin.js');
    if (typeof window.mountAdminUI === 'function') {
        window.mountAdminUI();
    }
}

async function ensureAdminAiModuleLoaded() {
    await loadScriptOnce('js/admin-ai.js');
    if (typeof window.mountAdminAiUI === 'function') {
        window.mountAdminAiUI();
    }
}

// ================= FORMATTING & PARSING UTILITIES =================

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function parseExternalLinks(raw) {
    const str = String(raw || '').trim();
    if (!str) return [];
    if (str.startsWith('[')) {
        try {
            const parsed = JSON.parse(str);
            if (Array.isArray(parsed)) {
                return parsed
                    .map(item => ({
                        title: String(item && item.title ? item.title : '').trim(),
                        url: String(item && item.url ? item.url : '').trim()
                    }))
                    .filter(item => item.url);
            }
        } catch (e) {}
    }
    return [{ title: '', url: str }];
}

function getExternalLinkMeta(url) {
    const raw = String(url || '').trim();
    let host = '';
    try {
        host = new URL(raw).hostname.replace(/^www\./i, '');
    } catch (e) {
        host = raw.replace(/^https?:\/\//i, '').split('/')[0] || 'ลิงก์ภายนอก';
    }
    const lower = host.toLowerCase();
    if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.watch')) {
        return { host, icon: 'ph-fill ph-facebook-logo', badgeBg: 'bg-blue-50 text-blue-600 border-blue-100', label: 'Facebook' };
    }
    if (lower.includes('drive.google.com')) {
        return { host, icon: 'ph-fill ph-google-drive-logo', badgeBg: 'bg-emerald-50 text-emerald-600 border-emerald-100', label: 'Google Drive' };
    }
    return { host, icon: 'ph-fill ph-folder-open', badgeBg: 'bg-red-50 text-[#d91b42] border-red-100', label: 'เว็บไซต์ภายนอก' };
}

function isRandomFileName(name) {
    const s = String(name || '').trim();
    if (!s) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{6,}$/i.test(s)) return true;
    if (/^[0-9a-f\-_]{16,}$/i.test(s)) return true;
    if (/^(IMG|DSC|DCIM|PXL|PHOTO|IMAGE|PIC|CERT|SCAN|FILE|DOC|PAGE|SLIDE|SCREENSHOT|S__)[\s\-_]*\d+/i.test(s)) return true;
    if (/^\d{1,6}$/.test(s)) return true;
    return false;
}

function getDuplicateNameSet(certs) {
    const counts = {};
    certs.forEach(c => {
        const n = String(c.recipientName || '').trim();
        if (n) counts[n] = (counts[n] || 0) + 1;
    });
    const dup = new Set();
    Object.keys(counts).forEach(k => {
        if (counts[k] >= 3) dup.add(k);
    });
    return dup;
}

function formatGradeRoom(c) {
    const g = String(c.grade || '').trim();
    const r = String(c.room || '').trim();
    if (g && r) return `${g}/${r}`;
    return g || r || '';
}

function parseThaiMonthOrder(label) {
    const s = String(label || '').trim();
    if (!s) return null;
    const mIdx = THAI_MONTHS.findIndex(m => s.includes(m));
    if (mIdx === -1) return null;
    const yMatch = s.match(/(25\d{2}|20\d{2})/);
    const year = yMatch ? parseInt(yMatch[1], 10) : 0;
    return year * 100 + (mIdx + 1);
}

function detectEducationLevel(c) {
    const text = `${c.recipientName || ''} ${c.grade || ''}`;
    if (/มัธยมศึกษาตอนต้น|ม\.\s*ต้น|(?:มัธยมศึกษาปีที่|ม\.)\s*[1-3](?!\d)/.test(text)) {
        return 'junior';
    }
    if (/มัธยมศึกษาตอนปลาย|ม\.\s*ปลาย|(?:มัธยมศึกษาปีที่|ม\.)\s*[4-6](?!\d)/.test(text)) {
        return 'senior';
    }
    return '';
}

function formatThaiDateFromInput(isoDate) {
    if (!isoDate) return '';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d) || m < 1 || m > 12) return isoDate;
    const beYear = y > 2400 ? y : y + 543;
    return `${d} ${THAI_MONTHS[m - 1]} ${beYear}`;
}

function formatThaiDateDisplay(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})T/);
    if (isoMatch) {
        const rawY = parseInt(isoMatch[1], 10);
        if (rawY > 2400) {
            const m = parseInt(isoMatch[2], 10);
            const d = parseInt(isoMatch[3], 10);
            if (m >= 1 && m <= 12) return `${d} ${THAI_MONTHS[m - 1]} ${rawY}`;
        } else {
            const dt = new Date(s);
            if (!isNaN(dt.getTime())) {
                const th = new Date(dt.getTime() + (7 * 60 * 60 * 1000));
                const d = th.getUTCDate();
                const m = th.getUTCMonth();
                const y = th.getUTCFullYear() + 543;
                return `${d} ${THAI_MONTHS[m]} ${y}`;
            }
        }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        return formatThaiDateFromInput(s);
    }
    return s;
}

function sortActivitiesList(list) {
    return list.slice().sort((a, b) => {
        const pinA = a.isPinned ? 1 : 0;
        const pinB = b.isPinned ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;

        const ordA = (a.sortOrder !== '' && a.sortOrder !== null && a.sortOrder !== undefined && !isNaN(Number(a.sortOrder)))
            ? Number(a.sortOrder)
            : null;
        const ordB = (b.sortOrder !== '' && b.sortOrder !== null && b.sortOrder !== undefined && !isNaN(Number(b.sortOrder)))
            ? Number(b.sortOrder)
            : null;

        if (ordA !== null && ordB !== null && ordA !== ordB) return ordA - ordB;
        if (ordA !== null && ordB === null) return -1;
        if (ordA === null && ordB !== null) return 1;

        return Number(b.createdAt || 0) - Number(a.createdAt || 0);
    });
}

// ================= UI HELPERS (TOAST & SHREDDER CONFIRM) =================

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    let bgClass = 'bg-gray-900 text-white';
    let icon = 'ph-fill ph-info';
    if (type === 'success') {
        bgClass = 'bg-emerald-600 text-white';
        icon = 'ph-fill ph-check-circle';
    } else if (type === 'error') {
        bgClass = 'bg-red-600 text-white';
        icon = 'ph-fill ph-warning-circle';
    }
    el.className = `${bgClass} px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2.5 animate-fade-in pointer-events-auto`;
    el.innerHTML = `<i class="${icon} text-base shrink-0"></i><span class="leading-snug">${escapeHtml(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(() => el.remove(), 250);
    }, type === 'error' ? 5000 : 3200);
}

function buildShredStrips(paperEl, wrapEl) {
    const STRIPS = 12;
    const W = 108;
    const sw = W / STRIPS;
    wrapEl.innerHTML = '';

    for (let i = 0; i < STRIPS; i++) {
        const strip = document.createElement('div');
        strip.className = 'shred-strip';
        strip.style.left = `${i * sw}px`;
        strip.style.width = `${sw + 0.5}px`;

        const spread = (i - (STRIPS - 1) / 2) * 2.2;
        const rot = (i - (STRIPS - 1) / 2) * 1.4;
        strip.style.setProperty('--sx', `${spread.toFixed(1)}px`);
        strip.style.setProperty('--sr', `${rot.toFixed(1)}deg`);
        strip.style.animationDelay = `${((i % 3) * 0.03).toFixed(2)}s`;

        const slice = paperEl.cloneNode(true);
        slice.removeAttribute('id');
        slice.classList.remove('shred-paper-feed');
        slice.style.left = `${-i * sw}px`;
        strip.appendChild(slice);
        wrapEl.appendChild(strip);
    }
}

function showConfirm(title, message) {
    return new Promise(resolve => {
        const modal = document.getElementById('modal-confirm');
        const stage = document.getElementById('shred-stage');
        const okBtn = document.getElementById('confirm-ok-btn');
        const okLabel = document.getElementById('confirm-ok-label');
        const cancelBtn = document.getElementById('confirm-cancel-btn');
        const paperEl = document.getElementById('shred-paper-template');
        const paperNameEl = document.getElementById('shred-paper-name');
        const stripsWrap = document.getElementById('shred-strips-wrap');

        document.getElementById('confirm-title').textContent = title || 'ยืนยันการดำเนินการ';
        document.getElementById('confirm-message').textContent = message || '';

        const quoted = String(message || '').match(/"([^"]+)"/);
        paperNameEl.textContent = (quoted && quoted[1]) ? quoted[1] : (title || 'document.pdf');

        let isRunning = false;
        stage.classList.remove('is-shredding');
        stripsWrap.innerHTML = '';
        okBtn.disabled = false;
        cancelBtn.disabled = false;
        okLabel.innerHTML = `<i class="ph-bold ph-trash text-base"></i> ยืนยันการลบ`;

        modal.classList.remove('hidden');

        function cleanup(val) {
            modal.classList.add('hidden');
            stage.classList.remove('is-shredding');
            stripsWrap.innerHTML = '';
            okBtn.disabled = false;
            cancelBtn.disabled = false;
            okBtn.onclick = null;
            cancelBtn.onclick = null;
            resolve(val);
        }

        okBtn.onclick = () => {
            if (isRunning) return;
            isRunning = true;
            okBtn.disabled = true;
            cancelBtn.disabled = true;

            buildShredStrips(paperEl, stripsWrap);
            void stage.offsetWidth;
            stage.classList.add('is-shredding');

            const duration = 1150;
            const startTime = performance.now();

            function tick(now) {
                const pct = Math.min(100, Math.round(((now - startTime) / duration) * 100));
                okLabel.innerHTML = `
                    <span class="shred-bars"><span></span><span></span><span></span></span>
                    <span>กำลังลบ... ${pct}%</span>`;
                if (pct < 100) {
                    requestAnimationFrame(tick);
                } else {
                    okLabel.innerHTML = `<i class="ph-bold ph-check-circle text-base"></i> กำลังดำเนินการ...`;
                    setTimeout(() => cleanup(true), 220);
                }
            }
            requestAnimationFrame(tick);
        };

        cancelBtn.onclick = () => {
            if (isRunning) return;
            cleanup(false);
        };
    });
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result || '');
            const idx = result.indexOf(',');
            resolve(idx !== -1 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ได้'));
        reader.readAsDataURL(file);
    });
}

// ================= API & DRIVE URL HELPERS =================

async function apiGet(params) {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${API_URL}?${qs}`, { method: 'GET', redirect: 'follow' });
    const text = await res.text();
    try {
        return JSON.parse(text);
    } catch (e) {
        throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
    }
}

async function apiPost(payload) {
    const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
    });
    const text = await res.text();
    let json;
    try {
        json = JSON.parse(text);
    } catch (e) {
        throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
    }
    if (json && json.authError) {
        logoutAdmin(true);
        throw new Error(json.error || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    }
    return json;
}

function updateActivityUrlParam(actId) {
    try {
        const url = new URL(window.location.href);
        if (actId) url.searchParams.set('act', actId);
        else url.searchParams.delete('act');
        window.history.replaceState({}, '', url.toString());
    } catch (e) {}
}

function getDriveThumbUrl(fileId, size = 'w600') {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=${size}`;
}

function getDriveImageUrl(fileId) {
    return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w1600`;
}

function getDriveDownloadUrl(fileId) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

function getDriveViewUrl(fileId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

function getDrivePreviewEmbedUrl(fileId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
}

function isPdfCert(cert) {
    const mime = String(cert.mimeType || '').toLowerCase();
    const name = String(cert.fileName || '').toLowerCase();
    return mime.includes('pdf') || name.endsWith('.pdf');
}

function renderVisitStats(stats) {
    if (!stats) return;
    const total = Number(stats.totalVisits || 0);
    const today = Number(stats.todayVisits || 0);
    const wrap = document.getElementById('footer-visit-stats');
    if (wrap) {
        document.getElementById('footer-total-visits').textContent = total.toLocaleString('th-TH');
        document.getElementById('footer-today-visits').textContent = today.toLocaleString('th-TH');
        wrap.classList.remove('hidden');
    }
    const statTotal = document.getElementById('stat-total-visits');
    const statToday = document.getElementById('stat-today-visits');
    if (statTotal) statTotal.textContent = total.toLocaleString('th-TH');
    if (statToday) statToday.textContent = today.toLocaleString('th-TH');
}

// ================= NAVIGATION, SECRET TAP & ADMIN ENTRY =================

function goHomePage() {
    const adminView = document.getElementById('admin-view');
    if (adminView && !adminView.classList.contains('hidden')) {
        exitAdminView();
    }
    currentActivityDetail = null;
    updateActivityUrlParam('');
    switchPublicTab('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initSecretLogoTap() {
    const btn = document.getElementById('secret-logo-btn');
    if (!btn) return;
    let tapCount = 0;
    let tapResetTimer = null;
    let singleTapTimer = null;

    btn.addEventListener('click', () => {
        tapCount++;
        clearTimeout(tapResetTimer);
        clearTimeout(singleTapTimer);

        if (tapCount >= 5) {
            tapCount = 0;
            if (adminToken) {
                enterAdminView();
            } else {
                document.getElementById('login-form').reset();
                document.getElementById('modal-login').classList.remove('hidden');
                setTimeout(() => document.getElementById('login-username').focus(), 100);
            }
            return;
        }

        singleTapTimer = setTimeout(() => {
            if (tapCount === 1) goHomePage();
        }, 320);

        tapResetTimer = setTimeout(() => {
            tapCount = 0;
        }, 2000);
    });
}

async function handleAdminLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    const btn = document.getElementById('btn-login-submit');
    btn.disabled = true;
    btn.textContent = 'กำลังเข้าสู่ระบบ...';

    try {
        const res = await apiPost({ action: 'login', username, password });
        if (!res || !res.success) {
            throw new Error((res && res.error) || 'เข้าสู่ระบบไม่สำเร็จ');
        }
        adminToken = res.token;
        adminUser = res.user;
        sessionStorage.setItem('kmsc_admin_token', adminToken);
        sessionStorage.setItem('kmsc_admin_user', JSON.stringify(adminUser));
        document.getElementById('modal-login').classList.add('hidden');
        showToast('เข้าสู่ระบบแอดมินเรียบร้อยแล้ว', 'success');
        await enterAdminView();
    } catch (err) {
        showToast(err.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'เข้าสู่ระบบ';
    }
}

async function enterAdminView() {
    try {
        await ensureAdminModuleLoaded();
        document.getElementById('public-view').classList.add('hidden');
        const adminView = document.getElementById('admin-view');
        if (adminView) adminView.classList.remove('hidden');

        const controls = document.getElementById('header-admin-controls');
        controls.classList.remove('hidden');
        controls.classList.add('flex');

        const userControls = document.getElementById('header-user-controls');
        if (userControls) {
            userControls.classList.add('hidden');
            userControls.classList.remove('flex');
        }

        const welcome = document.getElementById('admin-welcome-text');
        if (welcome) welcome.textContent = `ผู้ใช้งาน: ${(adminUser && adminUser.displayName) || 'ผู้ดูแลระบบ'}`;

        if (typeof loadAdminData === 'function') {
            loadAdminData();
        }
    } catch (err) {
        showToast(err.message || 'ไม่สามารถโหลดหน้าจัดการหลังบ้านได้', 'error');
    }
}

function exitAdminView() {
    const adminView = document.getElementById('admin-view');
    if (adminView) adminView.classList.add('hidden');
    document.getElementById('public-view').classList.remove('hidden');
    const controls = document.getElementById('header-admin-controls');
    controls.classList.add('hidden');
    controls.classList.remove('flex');
    if (typeof renderHeaderUserUI === 'function') renderHeaderUserUI();
    if (typeof loadPublicData === 'function') loadPublicData(true);
}

function logoutAdmin(silent = false) {
    adminToken = '';
    adminUser = null;
    sessionStorage.removeItem('kmsc_admin_token');
    sessionStorage.removeItem('kmsc_admin_user');
    exitAdminView();
    if (!silent) showToast('ออกจากระบบแล้ว', 'info');
}

// ================= PREVIEW MODAL =================

function updatePreviewSaveBtnUI() {
    const btn = document.getElementById('preview-save-btn');
    if (!btn || !currentPreviewCertId) return;
    const saved = typeof isCertSavedByUser === 'function' ? isCertSavedByUser(currentPreviewCertId) : false;
    if (saved) {
        btn.className = 'px-3.5 py-2 rounded-xl bg-[#d91b42] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors';
        btn.innerHTML = `<i class="ph-fill ph-bookmark-simple"></i> อยู่ในแฟ้มแล้ว`;
    } else {
        btn.className = 'px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-[#d91b42] text-xs font-bold flex items-center gap-1.5 transition-colors';
        btn.innerHTML = `<i class="ph-bold ph-bookmark-simple"></i> เก็บเข้าแฟ้ม`;
    }
}

function handlePreviewToggleSave() {
    if (!currentPreviewCertId) return;
    if (typeof toggleSaveCertToPortfolio === 'function') {
        toggleSaveCertToPortfolio(currentPreviewCertId);
    }
}

function updatePreviewNavUI() {
    const navWrap = document.getElementById('preview-nav-wrap');
    const prevBtn = document.getElementById('btn-preview-prev');
    const nextBtn = document.getElementById('btn-preview-next');
    const counterEl = document.getElementById('preview-nav-counter');
    if (!navWrap) return;

    const idx = currentPreviewList.findIndex(c => String(c.id) === String(currentPreviewCertId));
    if (currentPreviewList.length > 1 && idx !== -1) {
        navWrap.classList.remove('hidden');
        navWrap.classList.add('flex');
        if (counterEl) counterEl.textContent = `${idx + 1}/${currentPreviewList.length}`;
        if (prevBtn) prevBtn.disabled = idx <= 0;
        if (nextBtn) nextBtn.disabled = idx >= currentPreviewList.length - 1;
    } else {
        navWrap.classList.add('hidden');
        navWrap.classList.remove('flex');
    }
}

function navigatePreviewCert(delta) {
    if (!currentPreviewList || currentPreviewList.length <= 1) return;
    const idx = currentPreviewList.findIndex(c => String(c.id) === String(currentPreviewCertId));
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= currentPreviewList.length) return;
    renderPreviewCertContent(currentPreviewList[nextIdx], currentPreviewIsAdmin);
}

function renderPreviewCertContent(cert, isAdminSource) {
    if (!cert) return;
    currentPreviewCertId = String(cert.id);
    currentPreviewIsAdmin = Boolean(isAdminSource);

    const saveBtn = document.getElementById('preview-save-btn');
    if (saveBtn) {
        saveBtn.classList.toggle('hidden', isAdminSource);
        if (!isAdminSource) updatePreviewSaveBtnUI();
    }

    const acts = isAdminSource ? adminActivities : publicActivities;
    const act = acts.find(a => String(a.id) === String(cert.activityId));

    const titleName = isRandomFileName(cert.recipientName) ? (formatGradeRoom(cert) || 'ตัวอย่างเกียรติบัตร') : cert.recipientName;
    document.getElementById('preview-title').textContent = titleName;

    const subEl = document.getElementById('preview-subtitle');
    if (subEl) {
        const actNameHtml = act ? escapeHtml(act.name) : '';
        const certNoHtml = cert.certNo ? `<span class="cert-code font-bold text-[#d91b42]">KM ${escapeHtml(cert.certNo)}</span>` : '';
        subEl.innerHTML = [actNameHtml, certNoHtml].filter(Boolean).join(' • ');
    }

    document.getElementById('preview-open-drive').href = getDriveViewUrl(cert.fileId);
    document.getElementById('preview-download-btn').href = getDriveDownloadUrl(cert.fileId);

    const body = document.getElementById('preview-body');
    if (isPdfCert(cert)) {
        body.innerHTML = `<iframe src="${escapeHtml(getDrivePreviewEmbedUrl(cert.fileId))}" class="w-full h-[65vh] rounded-xl border-0 bg-white" allow="autoplay"></iframe>`;
    } else {
        body.innerHTML = `<img src="${escapeHtml(getDriveImageUrl(cert.fileId))}" alt="ตัวอย่างเกียรติบัตร" class="max-w-full max-h-[68vh] rounded-xl shadow-md object-contain bg-white" onerror="this.onerror=null;this.src='${escapeHtml(getDriveThumbUrl(cert.fileId, 'w1200'))}'">`;
    }

    updatePreviewNavUI();
}

function openPreviewModal(certId, isAdminSource = false, sourceHint = 'public') {
    let list = [];
    if (isAdminSource) {
        list = lastRenderedAdminCerts.length > 0 ? lastRenderedAdminCerts : adminCertificates;
    } else if (sourceHint === 'portfolio' && lastMyPortfolioCerts.length > 0) {
        list = lastMyPortfolioCerts;
    } else if (currentActivityDetail) {
        list = publicCertificates.filter(c => String(c.activityId) === String(currentActivityDetail.id));
    } else {
        list = publicCertificates;
    }

    const cert = list.find(c => String(c.id) === String(certId)) ||
        (isAdminSource ? adminCertificates : publicCertificates).find(c => String(c.id) === String(certId));
    if (!cert) return;

    currentPreviewList = list.some(c => String(c.id) === String(cert.id)) ? list : [cert];
    renderPreviewCertContent(cert, isAdminSource);
    document.getElementById('modal-preview').classList.remove('hidden');
}

function closePreviewModal() {
    document.getElementById('modal-preview').classList.add('hidden');
    document.getElementById('preview-body').innerHTML = '';
    currentPreviewList = [];
}

// ================= BOOTSTRAP =================

window.addEventListener('DOMContentLoaded', () => {
    initSecretLogoTap();
    if (typeof loadPublicData === 'function') {
        loadPublicData();
    }
});

window.addEventListener('keydown', (e) => {
    const modal = document.getElementById('modal-preview');
    if (!modal || modal.classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft') navigatePreviewCert(-1);
    else if (e.key === 'ArrowRight') navigatePreviewCert(1);
    else if (e.key === 'Escape') closePreviewModal();
});
