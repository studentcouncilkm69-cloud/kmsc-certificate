/**
 * =====================================================================
 * js/public.js - หน้าค้นหา, กิจกรรมทั้งหมด, แกลเลอรี, แชร์ QR, ตรวจสอบเลขที่ KM
 * =====================================================================
 */

// ================= TAB NAVIGATION =================

function switchPublicTab(tab) {
    currentActivityDetail = null;
    updateActivityUrlParam('');
    document.getElementById('section-activity-detail').classList.add('hidden');

    ['search', 'activities', 'verify'].forEach(t => {
        const sec = document.getElementById(`section-${t}`);
        const btn = document.getElementById(`tab-${t}`);
        if (t === tab) {
            sec.classList.remove('hidden');
            btn.classList.remove('tab-inactive');
            btn.classList.add('tab-active');
        } else {
            sec.classList.add('hidden');
            btn.classList.remove('tab-active');
            btn.classList.add('tab-inactive');
        }
    });

    if (tab === 'activities') {
        renderPublicActivities();
    } else if (tab === 'search') {
        renderGlobalSearch();
    }
}

// ================= PUBLIC DATA LOADING (WITH INSTANT CACHE) =================

function applyPublicPayload(res, handleUrlParams = false) {
    publicActivities = sortActivitiesList(res.activities || []);
    publicCertificates = res.certificates || [];
    if (res.contactSettings) contactSettings = res.contactSettings;
    googleClientId = String(res.googleClientId || '').trim();

    if (typeof renderHeaderUserUI === 'function') renderHeaderUserUI();
    renderVisitStats(res.stats);
    populatePublicYearFilters();

    if (currentActivityDetail) {
        const refreshed = publicActivities.find(a => String(a.id) === String(currentActivityDetail.id));
        if (refreshed) {
            currentActivityDetail = refreshed;
            renderActivityDetailCerts();
        }
    } else {
        renderGlobalSearch();
        renderPublicActivities();
    }

    if (handleUrlParams) {
        const params = new URLSearchParams(window.location.search);
        const verifyParam = params.get('verify');
        const actParam = params.get('act');
        if (verifyParam) {
            switchPublicTab('verify');
            const vInp = document.getElementById('verify-certno-input');
            if (vInp) vInp.value = verifyParam;
            runVerifyCert(verifyParam);
        } else if (actParam) {
            const matched = publicActivities.find(a => String(a.id) === String(actParam));
            if (matched) openActivityDetail(matched.id, false);
        }
    }
}

async function loadPublicData(skipCache = false) {
    let renderedFromCache = false;

    // 1. แสดงข้อมูลจาก Cache ทันที (ถ้ามี) เพื่อให้เว็บเปิดปุ๊บพร้อมใช้ปั๊บ
    if (!skipCache) {
        try {
            const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
            if (raw) {
                const cached = JSON.parse(raw);
                if (cached && cached.success && Array.isArray(cached.activities)) {
                    applyPublicPayload(cached, true);
                    renderedFromCache = true;
                }
            }
        } catch (e) {}
    }

    // 2. ดึงข้อมูลล่าสุดจากเซิร์ฟเวอร์มาอัปเดตเบื้องหลัง
    try {
        const visitedKey = 'kmsc_visited_session';
        const shouldCount = sessionStorage.getItem(visitedKey) ? '0' : '1';
        const res = await apiGet({ action: 'publicData', countVisit: shouldCount });
        if (!res || !res.success) {
            throw new Error((res && res.error) || 'โหลดข้อมูลไม่สำเร็จ');
        }
        if (shouldCount === '1') {
            sessionStorage.setItem(visitedKey, '1');
        }

        try {
            localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify(res));
        } catch (e) {}

        applyPublicPayload(res, !renderedFromCache);
    } catch (err) {
        console.error(err);
        if (!renderedFromCache) {
            showToast(err.message || 'ไม่สามารถโหลดข้อมูลเกียรติบัตรได้', 'error');
            document.getElementById('global-search-results').innerHTML = `
                <div class="bg-white rounded-[24px] border border-red-100 p-8 text-center">
                    <i class="ph-duotone ph-warning-circle text-4xl text-red-400 mb-2"></i>
                    <p class="text-sm font-bold text-gray-800 mb-1">ไม่สามารถโหลดข้อมูลได้</p>
                    <p class="text-xs text-gray-500 mb-4">${escapeHtml(err.message || 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต')}</p>
                    <button type="button" onclick="loadPublicData(true)" class="px-4 py-2 rounded-xl bg-[#d91b42] text-white text-xs font-bold">ลองใหม่อีกครั้ง</button>
                </div>`;
        }
    }
}

function populatePublicYearFilters() {
    const years = Array.from(new Set(publicActivities.map(a => String(a.year || '').trim()).filter(Boolean)))
        .sort((a, b) => Number(b) - Number(a));
    const optsHtml = `<option value="">ทุกปีการศึกษา</option>` + years.map(y => `<option value="${escapeHtml(y)}">ปีการศึกษา ${escapeHtml(y)}</option>`).join('');
    const gYear = document.getElementById('global-year-filter');
    const aYear = document.getElementById('activities-year-filter');
    const prevG = gYear.value;
    const prevA = aYear.value;
    gYear.innerHTML = optsHtml;
    aYear.innerHTML = optsHtml;
    if (years.includes(prevG)) gYear.value = prevG;
    if (years.includes(prevA)) aYear.value = prevA;
}

// ================= TAB 1: GLOBAL SEARCH =================

function onGlobalTypeChange() {
    const val = document.getElementById('global-type-filter').value;
    const input = document.getElementById('global-search-input');
    const icon = document.getElementById('global-search-icon');
    if (val === 'classroom') {
        input.placeholder = 'ค้นหาห้องเรียน เช่น ม.5/1 หรือ ชื่อกิจกรรม...';
        icon.className = 'ph ph-chalkboard-teacher absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none';
    } else if (val === 'individual') {
        input.placeholder = 'ค้นหาชื่อ-นามสกุล เลขประจำตัว หรือ ชื่อกิจกรรม...';
        icon.className = 'ph ph-user absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none';
    } else {
        input.placeholder = 'ค้นหาชื่อ-นามสกุล หรือ ชื่อกิจกรรม...';
        icon.className = 'ph ph-user absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none';
    }
    renderGlobalSearch();
}

function matchesCertTypeFilter(c, typeVal) {
    if (!typeVal || typeVal === 'all') return true;
    const isClass = String(c.certType || '').trim() === 'ห้องเรียน';
    if (typeVal === 'classroom') return isClass;
    if (typeVal === 'individual') return !isClass;
    return true;
}

function buildCertCardHTML(c, act, showActivityName = true, options = {}) {
    const safeId = escapeHtml(c.id).replace(/'/g, "\\'");
    const gradeRoom = formatGradeRoom(c);
    const hasCertNo = Boolean(String(c.certNo || '').trim());
    const isClass = String(c.certType || '').trim() === 'ห้องเรียน';
    const displayName = isRandomFileName(c.recipientName) ? (gradeRoom || 'เกียรติบัตร') : c.recipientName;
    const displayDate = formatThaiDateDisplay(c.issueDate);
    const isSaved = typeof isCertSavedByUser === 'function' ? isCertSavedByUser(c.id) : false;
    const safeCertNo = escapeHtml(c.certNo || '').replace(/'/g, "\\'");
    const previewSrc = options.previewSource || 'public';

    return `
        <div class="bg-white rounded-[22px] border border-gray-100 shadow-sm hover:shadow-md hover:border-red-100 transition-all p-4 flex flex-col justify-between gap-3">
            <div>
                <div class="flex items-start justify-between gap-2 mb-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${hasCertNo ? `<span class="cert-code px-2.5 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[11px] font-bold">KM ${escapeHtml(c.certNo)}</span>` : ''}
                        ${isClass ? `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">ห้องเรียน</span>` : ''}
                        ${gradeRoom ? `<span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold">${escapeHtml(gradeRoom)}</span>` : ''}
                        ${options.savedBadge ? `<span class="px-2 py-0.5 rounded-full bg-pink-50 text-[#d91b42] text-[10px] font-bold">เก็บไว้เอง</span>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${act && act.year ? `<span class="text-[10px] font-bold text-gray-400">ปี ${escapeHtml(act.year)}</span>` : ''}
                        <button type="button" onclick="toggleSaveCertToPortfolio('${safeId}', event)" title="${isSaved ? 'นำออกจากแฟ้มของฉัน' : 'เก็บเข้าแฟ้มของฉัน'}" class="w-7 h-7 rounded-full ${isSaved ? 'bg-red-50 text-[#d91b42]' : 'bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-[#d91b42]'} flex items-center justify-center transition-colors">
                            <i class="${isSaved ? 'ph-fill' : 'ph-bold'} ph-bookmark-simple text-sm"></i>
                        </button>
                    </div>
                </div>

                <h4 class="text-sm sm:text-base font-extrabold text-gray-900 leading-snug mb-1">${escapeHtml(displayName)}</h4>

                ${showActivityName && act ? `
                    <p class="text-xs text-gray-600 font-medium line-clamp-2 mb-1.5 flex items-start gap-1">
                        <i class="ph-fill ph-certificate text-[#d91b42] shrink-0 mt-0.5"></i>
                        <span>${escapeHtml(act.name)}</span>
                    </p>` : ''}

                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
                    ${c.award ? `<span class="inline-flex items-center gap-1 text-amber-700 font-bold"><i class="ph-fill ph-medal"></i> ${escapeHtml(c.award)}</span>` : ''}
                    ${displayDate ? `<span class="inline-flex items-center gap-1"><i class="ph ph-calendar"></i> ${escapeHtml(displayDate)}</span>` : ''}
                </div>
            </div>

            <div class="pt-2.5 border-t border-gray-50 flex items-center gap-1.5">
                <button type="button" onclick="openPreviewModal('${safeId}', false, '${previewSrc}')" class="flex-1 py-2 px-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center gap-1 transition-colors">
                    <i class="ph-bold ph-eye"></i> ดูตัวอย่าง
                </button>
                <a href="${escapeHtml(getDriveDownloadUrl(c.fileId))}" target="_blank" rel="noopener" class="flex-1 py-2 px-2.5 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm transition-colors">
                    <i class="ph-bold ph-download-simple"></i> ดาวน์โหลด
                </a>
                ${options.showVerifyLink && hasCertNo ? `
                    <button type="button" onclick="copyCertVerifyLink('${safeCertNo}')" title="คัดลอกลิงก์ยืนยันเลขที่ KM" class="w-9 h-9 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 transition-colors">
                        <i class="ph-bold ph-shield-check text-base"></i>
                    </button>` : ''}
            </div>
        </div>`;
}

function renderGlobalSearch() {
    const box = document.getElementById('global-search-results');
    const q = String(document.getElementById('global-search-input').value || '').trim().toLowerCase();
    const typeVal = document.getElementById('global-type-filter').value;
    const year = document.getElementById('global-year-filter').value;

    const actMap = {};
    const certsByAct = {};
    const galleryOnlyActIds = new Set();

    publicActivities.forEach(a => {
        actMap[a.id] = a;
        certsByAct[a.id] = [];
        if (a.displayMode === 'gallery') galleryOnlyActIds.add(a.id);
    });
    publicCertificates.forEach(c => {
        if (certsByAct[c.activityId]) certsByAct[c.activityId].push(c);
    });

    if (!q && !year && typeVal === 'all') {
        box.innerHTML = `
            <div class="bg-white rounded-[24px] border border-gray-100 shadow-sm overflow-hidden">
                <div class="px-6 py-9 sm:py-10 text-center">
                    <div class="w-14 h-14 rounded-2xl bg-red-50 text-[#d91b42] flex items-center justify-center mx-auto mb-3.5 shadow-sm">
                        <i class="ph-bold ph-magnifying-glass text-2xl"></i>
                    </div>
                    <h4 class="text-sm sm:text-base font-extrabold text-gray-900 mb-1.5">พิมพ์ชื่อ-นามสกุล, ห้องเรียน หรือ ชื่อกิจกรรมเพื่อค้นหา</h4>
                    <p class="text-xs sm:text-sm text-gray-400">มีเกียรติบัตรพร้อมดาวน์โหลดในระบบทั้งหมด <strong class="text-gray-600">${publicCertificates.length.toLocaleString('th-TH')}</strong> รายการ</p>
                </div>
                <button type="button" onclick="switchPublicTab('activities')" class="w-full bg-red-50/70 hover:bg-red-50 border-t border-red-100/80 px-5 py-3.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-[#d91b42] transition-colors cursor-pointer group">
                    <i class="ph-bold ph-squares-four text-base"></i>
                    <span>หาไม่เจอใช่ไหม? เลือกดูจาก <span class="underline underline-offset-2">"กิจกรรมทั้งหมด"</span></span>
                    <i class="ph-bold ph-arrow-right group-hover:translate-x-0.5 transition-transform"></i>
                </button>
            </div>`;
        return;
    }

    const matchedActivities = publicActivities.filter(a => {
        if (year && String(a.year) !== String(year)) return false;
        if (!q) return false;
        const linksText = parseExternalLinks(a.externalUrl).map(l => l.title).join(' ');
        const hay = `${a.name || ''} ${a.organizer || ''} ${a.category || ''} ${a.desc || ''} ${linksText}`.toLowerCase();
        return hay.includes(q);
    });

    const matchedCerts = publicCertificates.filter(c => {
        const act = actMap[c.activityId];
        if (!act) return false;
        if (year && String(act.year) !== String(year)) return false;
        if (!matchesCertTypeFilter(c, typeVal)) return false;
        if (galleryOnlyActIds.has(c.activityId) && isRandomFileName(c.recipientName)) return false;
        if (!q) return true;
        const gr = formatGradeRoom(c);
        const hay = `${c.recipientName || ''} ${c.certNo || ''} km ${c.certNo || ''} ${c.studentId || ''} ${gr} ${c.award || ''} ${act.name || ''} ${act.organizer || ''}`.toLowerCase();
        return hay.includes(q);
    });

    if (matchedActivities.length === 0 && matchedCerts.length === 0) {
        box.innerHTML = `
            <div class="bg-white rounded-[24px] border border-gray-100 shadow-sm overflow-hidden">
                <div class="px-6 py-9 text-center">
                    <div class="w-12 h-12 rounded-2xl bg-gray-50 text-gray-300 flex items-center justify-center mx-auto mb-3">
                        <i class="ph-duotone ph-magnifying-glass text-3xl"></i>
                    </div>
                    <p class="text-sm font-bold text-gray-800 mb-1">ไม่พบเกียรติบัตรที่ตรงกับคำค้นหา</p>
                    <p class="text-xs text-gray-400">ลองตรวจสอบการสะกดชื่อ หรือค้นหาด้วยชื่อกิจกรรมดูอีกครั้ง</p>
                </div>
                <button type="button" onclick="switchPublicTab('activities')" class="w-full bg-red-50/70 hover:bg-red-50 border-t border-red-100/80 px-5 py-3.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-[#d91b42] transition-colors cursor-pointer group">
                    <i class="ph-bold ph-squares-four text-base"></i>
                    <span>หาไม่เจอใช่ไหม? เลือกดูจาก <span class="underline underline-offset-2">"กิจกรรมทั้งหมด"</span></span>
                    <i class="ph-bold ph-arrow-right group-hover:translate-x-0.5 transition-transform"></i>
                </button>
            </div>`;
        return;
    }

    let html = '';

    if (matchedActivities.length > 0) {
        html += `
            <div class="mb-5">
                <p class="text-xs font-bold text-gray-500 mb-2.5 px-1">กิจกรรมที่เกี่ยวข้อง (${matchedActivities.length})</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${matchedActivities.slice(0, 8).map(a => {
                        const extLinks = parseExternalLinks(a.externalUrl);
                        const safeId = escapeHtml(a.id).replace(/'/g, "\\'");
                        const count = (certsByAct[a.id] || []).length;
                        if (extLinks.length === 1) {
                            return `
                                <a href="${escapeHtml(extLinks[0].url)}" target="_blank" rel="noopener" class="bg-white rounded-2xl border border-gray-100 hover:border-red-200 p-3.5 shadow-sm flex items-center justify-between gap-3 transition-all">
                                    <div class="min-w-0">
                                        <div class="flex items-center gap-1.5 mb-1">
                                            <span class="px-2 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold">ปี ${escapeHtml(a.year)}</span>
                                            <span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold">ลิงก์ภายนอก</span>
                                        </div>
                                        <p class="text-xs sm:text-sm font-extrabold text-gray-900 truncate">${escapeHtml(a.name)}</p>
                                    </div>
                                    <i class="ph-bold ph-arrow-square-out text-gray-400 text-lg shrink-0"></i>
                                </a>`;
                        }
                        return `
                            <button type="button" onclick="openActivityDetail('${safeId}')" class="text-left bg-white rounded-2xl border border-gray-100 hover:border-red-200 p-3.5 shadow-sm flex items-center justify-between gap-3 transition-all">
                                <div class="min-w-0">
                                    <div class="flex items-center gap-1.5 mb-1">
                                        <span class="px-2 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold">ปี ${escapeHtml(a.year)}</span>
                                        ${extLinks.length > 1
                                            ? `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold">${extLinks.length} โฟลเดอร์ย่อย</span>`
                                            : `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">${count.toLocaleString('th-TH')} ใบ</span>`
                                        }
                                    </div>
                                    <p class="text-xs sm:text-sm font-extrabold text-gray-900 truncate">${escapeHtml(a.name)}</p>
                                </div>
                                <i class="ph-bold ph-caret-right text-gray-400 text-lg shrink-0"></i>
                            </button>`;
                    }).join('')}
                </div>
            </div>`;
    }

    if (matchedCerts.length > 0) {
        const limit = 60;
        const shown = matchedCerts.slice(0, limit);
        html += `
            <div class="flex items-center justify-between mb-2.5 px-1">
                <p class="text-xs font-bold text-gray-500">พบเกียรติบัตร ${matchedCerts.length.toLocaleString('th-TH')} รายการ ${matchedCerts.length > limit ? `(แสดง ${limit} รายการแรก — พิมพ์ชื่อให้ชัดเจนขึ้นเพื่อกรองเพิ่ม)` : ''}</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                ${shown.map(c => buildCertCardHTML(c, actMap[c.activityId], true)).join('')}
            </div>`;
    }

    box.innerHTML = html;
}

// ================= TAB 2: PUBLIC ACTIVITIES =================

function renderPublicActivities() {
    const grid = document.getElementById('public-activities-grid');
    const year = document.getElementById('activities-year-filter').value;

    const countMap = {};
    publicCertificates.forEach(c => {
        countMap[c.activityId] = (countMap[c.activityId] || 0) + 1;
    });

    const list = publicActivities.filter(a => !year || String(a.year) === String(year));
    if (list.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full bg-white rounded-[24px] border border-gray-100 p-10 text-center">
                <i class="ph-duotone ph-folder-dashed text-4xl text-gray-300 mb-2"></i>
                <p class="text-sm font-bold text-gray-700">ยังไม่มีกิจกรรมในปีการศึกษานี้</p>
            </div>`;
        return;
    }

    grid.innerHTML = list.map(a => {
        const count = countMap[a.id] || 0;
        const extLinks = parseExternalLinks(a.externalUrl);
        const safeId = escapeHtml(a.id).replace(/'/g, "\\'");
        const coverHtml = a.coverUrl
            ? `<img src="${escapeHtml(a.coverUrl)}" alt="${escapeHtml(a.name)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" onerror="this.style.display='none'">`
            : `<i class="ph-fill ph-certificate text-5xl text-white/35"></i>`;

        let actionBadge = `<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">${count.toLocaleString('th-TH')} ใบ</span>`;
        if (extLinks.length === 1) {
            const meta = getExternalLinkMeta(extLinks[0].url);
            actionBadge = `<span class="px-2.5 py-1 rounded-full ${meta.badgeBg} border text-[11px] font-bold inline-flex items-center gap-1"><i class="${meta.icon}"></i> เปิดลิงก์ภายนอก</span>`;
        } else if (extLinks.length > 1) {
            actionBadge = `<span class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold inline-flex items-center gap-1"><i class="ph-fill ph-folders"></i> ${extLinks.length} โฟลเดอร์ย่อย</span>`;
        }

        const cardInner = `
            <div class="h-36 hero-gradient relative overflow-hidden flex items-center justify-center">
                ${coverHtml}
                <div class="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                    ${a.isPinned ? `<span class="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10px] font-extrabold shadow-sm inline-flex items-center gap-1"><i class="ph-fill ph-push-pin"></i> ปักหมุด</span>` : ''}
                    <span class="px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white text-[10px] font-bold">ปี ${escapeHtml(a.year)}</span>
                </div>
                ${a.displayMode === 'gallery' && extLinks.length === 0 ? `<span class="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white/90 text-[#d91b42] text-[10px] font-bold shadow-sm inline-flex items-center gap-1"><i class="ph-bold ph-images"></i> แกลเลอรี</span>` : ''}
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                    <h4 class="text-sm sm:text-base font-extrabold text-gray-900 group-hover:text-[#d91b42] transition-colors line-clamp-2 leading-snug mb-1">${escapeHtml(a.name)}</h4>
                    ${a.organizer ? `<p class="text-[11px] text-gray-500 font-medium mb-1 flex items-center gap-1"><i class="ph-fill ph-buildings text-gray-400"></i> ${escapeHtml(a.organizer)}</p>` : ''}
                    ${a.desc ? `<p class="text-xs text-gray-400 line-clamp-2 leading-relaxed">${escapeHtml(a.desc)}</p>` : ''}
                </div>
                <div class="flex items-center justify-between pt-2.5 border-t border-gray-50">
                    ${actionBadge}
                    <span class="text-xs font-bold text-[#d91b42] inline-flex items-center gap-1">
                        ${extLinks.length === 1 ? 'เปิดเว็บ' : 'ดูรายการ'} <i class="ph-bold ${extLinks.length === 1 ? 'ph-arrow-square-out' : 'ph-arrow-right'}"></i>
                    </span>
                </div>
            </div>`;

        if (extLinks.length === 1) {
            return `<a href="${escapeHtml(extLinks[0].url)}" target="_blank" rel="noopener" class="group bg-white rounded-[22px] border border-gray-100 shadow-sm hover:shadow-md hover:border-red-100 overflow-hidden flex flex-col transition-all">${cardInner}</a>`;
        }

        return `<div onclick="openActivityDetail('${safeId}')" class="group cursor-pointer bg-white rounded-[22px] border border-gray-100 shadow-sm hover:shadow-md hover:border-red-100 overflow-hidden flex flex-col transition-all">${cardInner}</div>`;
    }).join('');
}

// ================= ACTIVITY DETAIL VIEW =================

function openActivityDetail(actId, shouldUpdateUrl = true) {
    const act = publicActivities.find(a => String(a.id) === String(actId));
    if (!act) return;

    const extLinks = parseExternalLinks(act.externalUrl);
    if (extLinks.length === 1) {
        window.open(extLinks[0].url, '_blank', 'noopener');
        return;
    }

    currentActivityDetail = act;
    detailVisibleCount = 24;
    currentDetailLevelFilter = 'all';
    if (shouldUpdateUrl) updateActivityUrlParam(act.id);

    ['search', 'activities', 'verify'].forEach(t => {
        document.getElementById(`section-${t}`).classList.add('hidden');
    });
    document.getElementById('section-activity-detail').classList.remove('hidden');

    const coverBox = document.getElementById('detail-cover-box');
    coverBox.innerHTML = act.coverUrl
        ? `<img src="${escapeHtml(act.coverUrl)}" alt="${escapeHtml(act.name)}" class="w-full h-full object-cover" onerror="this.style.display='none'">`
        : `<i class="ph-fill ph-certificate text-5xl"></i>`;

    const actCerts = publicCertificates.filter(c => String(c.activityId) === String(act.id));
    currentActivityTotalCerts = actCerts.length;
    isCurrentActivityGalleryOnly = act.displayMode === 'gallery';
    currentDetailViewMode = isCurrentActivityGalleryOnly ? 'gallery' : 'list';
    currentActivityDuplicateNames = getDuplicateNameSet(actCerts);

    document.getElementById('detail-year').textContent = `ปีการศึกษา ${act.year || '-'}`;
    document.getElementById('detail-name').textContent = act.name || '';
    document.getElementById('detail-desc').textContent = act.desc || '';
    document.getElementById('detail-desc').classList.toggle('hidden', !act.desc);

    const orgBadge = document.getElementById('detail-organizer');
    if (act.organizer) {
        orgBadge.textContent = `ผู้ดูแล: ${act.organizer}`;
        orgBadge.classList.remove('hidden');
    } else {
        orgBadge.classList.add('hidden');
    }

    const countBadge = document.getElementById('detail-count');
    if (extLinks.length > 1 && actCerts.length === 0) {
        countBadge.textContent = `${extLinks.length} โฟลเดอร์ย่อย`;
    } else {
        countBadge.textContent = `${actCerts.length.toLocaleString('th-TH')} เกียรติบัตร`;
    }

    const extBox = document.getElementById('detail-external-links-box');
    if (extLinks.length > 1) {
        extBox.classList.remove('hidden');
        extBox.innerHTML = `
            <div class="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5">
                <div class="flex items-center gap-2 mb-3.5">
                    <div class="w-7 h-7 rounded-full bg-red-50 text-[#d91b42] flex items-center justify-center">
                        <i class="ph-fill ph-folders text-base"></i>
                    </div>
                    <div>
                        <h3 class="text-sm font-extrabold text-gray-900">เลือกโฟลเดอร์ / ส่วนที่ต้องการเปิดดู</h3>
                        <p class="text-[11px] text-gray-500">แตะการ์ดด้านล่างเพื่อเปิดดูเกียรติบัตรในแต่ละส่วน</p>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    ${extLinks.map((lnk, idx) => {
                        const meta = getExternalLinkMeta(lnk.url);
                        const label = lnk.title || `ส่วนที่ ${idx + 1}`;
                        return `
                            <a href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener" class="group bg-gray-50/70 hover:bg-white border border-gray-200 hover:border-[#d91b42] rounded-2xl p-4 flex items-center gap-3.5 transition-all hover:shadow-md">
                                <div class="w-11 h-11 rounded-2xl ${meta.badgeBg} border flex items-center justify-center text-xl shrink-0">
                                    <i class="${meta.icon}"></i>
                                </div>
                                <div class="min-w-0 flex-1">
                                    <p class="text-sm font-extrabold text-gray-900 group-hover:text-[#d91b42] truncate">${escapeHtml(label)}</p>
                                    <p class="text-[11px] text-gray-500 truncate">${escapeHtml(meta.label)}</p>
                                </div>
                                <i class="ph-bold ph-arrow-square-out text-gray-400 group-hover:text-[#d91b42] text-base shrink-0"></i>
                            </a>`;
                    }).join('')}
                </div>
            </div>`;
    } else {
        extBox.classList.add('hidden');
        extBox.innerHTML = '';
    }

    const onlyExternal = extLinks.length > 1 && actCerts.length === 0;
    document.getElementById('detail-controls-wrap').classList.toggle('hidden', onlyExternal);
    document.getElementById('detail-summary-bar').classList.toggle('hidden', onlyExternal);
    document.getElementById('detail-certs-grid').classList.toggle('hidden', onlyExternal);
    document.getElementById('detail-gallery-hint').classList.add('hidden');
    document.getElementById('detail-load-more-wrap').classList.add('hidden');

    if (onlyExternal) {
        currentActivitySubfolders = [];
        document.getElementById('detail-subfolder-wrap').classList.add('hidden');
        document.getElementById('detail-quick-filters').classList.add('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
    }

    const subCounts = {};
    actCerts.forEach(c => {
        const gr = formatGradeRoom(c);
        if (gr) subCounts[gr] = (subCounts[gr] || 0) + 1;
    });
    const rawSubNames = Object.keys(subCounts);
    const isMonthlyFolders = rawSubNames.length > 0 && rawSubNames.every(name => parseThaiMonthOrder(name) !== null);
    const subfolderNames = rawSubNames.sort((a, b) => {
        if (isMonthlyFolders) return parseThaiMonthOrder(b) - parseThaiMonthOrder(a);
        return a.localeCompare(b, 'th', { numeric: true });
    });
    currentActivitySubfolders = subfolderNames.map(name => ({ name, count: subCounts[name] }));

    const subWrap = document.getElementById('detail-subfolder-wrap');
    const subSelect = document.getElementById('detail-subfolder-filter');
    if (currentActivitySubfolders.length > 1) {
        const defaultLabel = isCurrentActivityGalleryOnly
            ? '-- กรุณาเลือกหมวดหมู่ / กิจกรรมย่อย / ห้องเรียน --'
            : `ทุกหมวดหมู่ / ทุกเดือน (${actCerts.length})`;
        subSelect.innerHTML = `<option value="">${defaultLabel}</option>` +
            currentActivitySubfolders.map(sf => `<option value="${escapeHtml(sf.name)}">${escapeHtml(sf.name)} (${sf.count} ใบ)</option>`).join('');
        subSelect.value = (!isCurrentActivityGalleryOnly && isMonthlyFolders) ? currentActivitySubfolders[0].name : '';
        subWrap.classList.toggle('hidden', !isCurrentActivityGalleryOnly);
    } else {
        subSelect.innerHTML = `<option value="">ทุกหมวดหมู่ / ทุกห้อง</option>`;
        subSelect.value = '';
        subWrap.classList.add('hidden');
    }

    document.getElementById('detail-type-filter').value = 'all';
    document.getElementById('detail-search-input').value = '';
    const typeWrap = document.getElementById('detail-type-wrap');
    const searchWrap = document.getElementById('detail-search-wrap');
    if (isCurrentActivityGalleryOnly) {
        typeWrap.classList.add('hidden');
        searchWrap.className = 'sm:col-span-12 relative';
        document.getElementById('detail-search-input').placeholder = 'ค้นหาชื่อหมวดหมู่ / กิจกรรมย่อย / ห้องเรียน...';
    } else {
        typeWrap.classList.remove('hidden');
        searchWrap.className = 'sm:col-span-8 relative';
        document.getElementById('detail-search-input').placeholder = 'ค้นหาชื่อ-นามสกุล ในกิจกรรมนี้...';
    }

    document.getElementById('detail-view-toggle').classList.toggle('hidden', isCurrentActivityGalleryOnly);
    updateDetailViewToggleUI();
    renderActivityDetailCerts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeActivityDetail() {
    currentActivityDetail = null;
    currentActivitySubfolders = [];
    updateActivityUrlParam('');
    switchPublicTab('activities');
}

function setDetailViewMode(mode) {
    currentDetailViewMode = mode;
    detailVisibleCount = 24;
    const subWrap = document.getElementById('detail-subfolder-wrap');
    if (subWrap && currentActivitySubfolders.length > 1) {
        subWrap.classList.toggle('hidden', mode !== 'gallery');
    }
    updateDetailViewToggleUI();
    renderActivityDetailCerts();
}

function updateDetailViewToggleUI() {
    const btnList = document.getElementById('btn-view-list');
    const btnGal = document.getElementById('btn-view-gallery');
    const activeCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors bg-[#d91b42] text-white shadow-sm';
    const inactiveCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors text-gray-600 hover:bg-gray-100';
    if (currentDetailViewMode === 'gallery') {
        btnGal.className = activeCls;
        btnList.className = inactiveCls;
    } else {
        btnList.className = activeCls;
        btnGal.className = inactiveCls;
    }
}

function selectDetailSubfolder(sfName) {
    const sel = document.getElementById('detail-subfolder-filter');
    if (sel) sel.value = sfName;
    if (sfName) {
        const searchInp = document.getElementById('detail-search-input');
        if (searchInp) searchInp.value = '';
    }
    detailVisibleCount = 24;
    renderActivityDetailCerts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function onDetailSubfolderChange() {
    detailVisibleCount = 24;
    renderActivityDetailCerts();
}

function setDetailLevelFilter(level) {
    currentDetailLevelFilter = level;
    detailVisibleCount = 24;
    renderActivityDetailCerts();
}

function onDetailTypeChange() {
    detailVisibleCount = 24;
    renderActivityDetailCerts();
}

function onDetailSearchInput() {
    detailVisibleCount = 24;
    renderActivityDetailCerts();
}

function loadMoreDetailCerts() {
    detailVisibleCount += 24;
    renderActivityDetailCerts();
}

function renderActivityDetailCerts() {
    if (!currentActivityDetail) return;
    const act = currentActivityDetail;
    const q = String(document.getElementById('detail-search-input').value || '').trim().toLowerCase();
    const typeVal = document.getElementById('detail-type-filter').value;
    const subVal = document.getElementById('detail-subfolder-filter').value;

    const isGallery = currentDetailViewMode === 'gallery';
    document.getElementById('detail-gallery-hint').classList.toggle('hidden', !isGallery);

    const grid = document.getElementById('detail-certs-grid');
    const summary = document.getElementById('detail-result-summary');
    const loadMoreWrap = document.getElementById('detail-load-more-wrap');
    const quickWrap = document.getElementById('detail-quick-filters');
    const subPillsEl = document.getElementById('detail-subfolder-pills');
    const levelPillsEl = document.getElementById('detail-level-pills');

    if (isGallery && currentActivitySubfolders.length > 1 && !subVal) {
        if (quickWrap) quickWrap.classList.add('hidden');
        const matchedFolders = q
            ? currentActivitySubfolders.filter(sf => sf.name.toLowerCase().includes(q))
            : currentActivitySubfolders;

        if (!q || matchedFolders.length > 0) {
            summary.innerHTML = q
                ? `พบ ${matchedFolders.length.toLocaleString('th-TH')} หมวดหมู่ที่ตรงกัน`
                : `มีทั้งหมด ${currentActivitySubfolders.length.toLocaleString('th-TH')} หมวด (${currentActivityTotalCerts.toLocaleString('th-TH')} เกียรติบัตร)`;
            loadMoreWrap.classList.add('hidden');
            grid.className = 'grid grid-cols-1 gap-4';
            grid.innerHTML = `
                <div class="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 sm:p-7 text-center">
                    <div class="w-12 h-12 rounded-2xl bg-red-50 text-[#d91b42] flex items-center justify-center mx-auto mb-3">
                        <i class="ph-bold ph-folder-open text-2xl"></i>
                    </div>
                    <h3 class="text-sm sm:text-base font-extrabold text-gray-900 mb-1">กรุณาเลือกหมวดหมู่ / กิจกรรมย่อยก่อน</h3>
                    <p class="text-xs text-gray-400 mb-5">แตะเลือกหมวดหมู่หรือห้องเรียนที่ต้องการด้านล่าง เพื่อเปิดดูตัวอย่างและดาวน์โหลดเกียรติบัตร</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                        ${matchedFolders.map(sf => {
                            const safeSf = escapeHtml(sf.name).replace(/'/g, "\\'");
                            return `
                                <button type="button" onclick="selectDetailSubfolder('${safeSf}')" class="group bg-white hover:bg-red-50/40 border border-gray-200 hover:border-[#d91b42] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-all shadow-sm hover:shadow">
                                    <div class="flex items-center gap-2.5 min-w-0">
                                        <i class="ph-fill ph-folder text-gray-400 group-hover:text-[#d91b42] text-lg shrink-0 transition-colors"></i>
                                        <span class="text-xs sm:text-sm font-bold text-gray-800 group-hover:text-[#d91b42] truncate transition-colors">${escapeHtml(sf.name)}</span>
                                    </div>
                                    <span class="px-2.5 py-1 rounded-full bg-gray-100 group-hover:bg-red-100 text-gray-600 group-hover:text-[#d91b42] text-[11px] font-bold shrink-0 transition-colors">${sf.count.toLocaleString('th-TH')} ใบ</span>
                                </button>`;
                        }).join('')}
                    </div>
                </div>`;
            return;
        }
    }

    const baseFiltered = publicCertificates.filter(c => {
        if (String(c.activityId) !== String(act.id)) return false;
        if (!isCurrentActivityGalleryOnly && !matchesCertTypeFilter(c, typeVal)) return false;
        const gr = formatGradeRoom(c);
        if (subVal && gr !== subVal) return false;
        if (!q) return true;
        const hay = `${c.recipientName || ''} ${c.certNo || ''} km ${c.certNo || ''} ${c.studentId || ''} ${gr} ${c.award || ''}`.toLowerCase();
        return hay.includes(q);
    });

    const juniorInBase = baseFiltered.filter(c => detectEducationLevel(c) === 'junior');
    const seniorInBase = baseFiltered.filter(c => detectEducationLevel(c) === 'senior');
    const hasBothLevels = !isGallery && juniorInBase.length > 0 && seniorInBase.length > 0;

    const showSubPills = !isGallery && currentActivitySubfolders.length > 0;
    if (quickWrap && subPillsEl && levelPillsEl) {
        if (showSubPills) {
            subPillsEl.classList.remove('hidden');
            const pills = [];
            if (currentActivitySubfolders.length > 1) {
                const allActive = !subVal;
                pills.push(`
                    <button type="button" onclick="selectDetailSubfolder('')" class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${allActive ? 'bg-[#d91b42] text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-600 hover:border-red-200 hover:text-[#d91b42]'}">
                        ทั้งหมด (${currentActivityTotalCerts})
                    </button>`);
            }
            currentActivitySubfolders.forEach(sf => {
                const isActive = currentActivitySubfolders.length === 1 || subVal === sf.name;
                const safeSf = escapeHtml(sf.name).replace(/'/g, "\\'");
                const isMonth = parseThaiMonthOrder(sf.name) !== null;
                pills.push(`
                    <button type="button" onclick="selectDetailSubfolder('${currentActivitySubfolders.length === 1 ? '' : safeSf}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-all shrink-0 ${isActive ? 'bg-[#d91b42] text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:border-red-200 hover:text-[#d91b42]'}">
                        <i class="${isMonth ? 'ph-fill ph-calendar-blank' : 'ph-fill ph-folder'} text-sm"></i>
                        <span>${escapeHtml(sf.name)}</span>
                        <span class="px-1.5 py-0.5 rounded-full text-[10px] ${isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}">${sf.count}</span>
                    </button>`);
            });
            subPillsEl.innerHTML = pills.join('');
        } else {
            subPillsEl.classList.add('hidden');
            subPillsEl.innerHTML = '';
        }

        if (hasBothLevels) {
            levelPillsEl.classList.remove('hidden');
            const lvBtn = (val, label, count) => {
                const active = currentDetailLevelFilter === val;
                return `
                    <button type="button" onclick="setDetailLevelFilter('${val}')" class="px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all shrink-0 ${active ? 'bg-gray-900 text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}">
                        ${label} (${count})
                    </button>`;
            };
            levelPillsEl.innerHTML =
                `<span class="text-[11px] font-bold text-gray-400 shrink-0">ระดับชั้น:</span>` +
                lvBtn('all', 'ทั้งหมด', baseFiltered.length) +
                lvBtn('junior', 'ม.ต้น', juniorInBase.length) +
                lvBtn('senior', 'ม.ปลาย', seniorInBase.length);
        } else {
            levelPillsEl.classList.add('hidden');
            levelPillsEl.innerHTML = '';
            if (currentDetailLevelFilter !== 'all') currentDetailLevelFilter = 'all';
        }

        quickWrap.classList.toggle('hidden', !showSubPills && !hasBothLevels);
    }

    const filtered = hasBothLevels && currentDetailLevelFilter !== 'all'
        ? baseFiltered.filter(c => detectEducationLevel(c) === currentDetailLevelFilter)
        : baseFiltered;

    if (filtered.length === 0) {
        summary.innerHTML = 'ไม่พบรายการที่ตรงกัน';
        loadMoreWrap.classList.add('hidden');
        grid.className = 'grid grid-cols-1 gap-4';
        grid.innerHTML = `
            <div class="bg-white rounded-[24px] border border-gray-100 p-10 text-center">
                <i class="ph-duotone ph-magnifying-glass text-4xl text-gray-300 mb-2"></i>
                <p class="text-sm font-bold text-gray-700">ไม่พบเกียรติบัตรที่ตรงกับคำค้นหา</p>
            </div>`;
        return;
    }

    const shown = filtered.slice(0, detailVisibleCount);
    const backToFoldersBtn = (isGallery && currentActivitySubfolders.length > 1 && subVal)
        ? `<button type="button" onclick="selectDetailSubfolder('')" class="px-2.5 py-1 rounded-full bg-red-50 hover:bg-red-100 text-[#d91b42] text-[11px] font-bold inline-flex items-center gap-1 transition-colors"><i class="ph-bold ph-folders"></i> เลือกหมวดหมู่อื่น</button>`
        : '';
    summary.innerHTML = `<span>กำลังแสดง ${shown.length.toLocaleString('th-TH')} จาก ${filtered.length.toLocaleString('th-TH')} รายการ</span> ${backToFoldersBtn}`;

    if (filtered.length > shown.length) {
        loadMoreWrap.classList.remove('hidden');
        document.getElementById('btn-detail-load-more').innerHTML = `<i class="ph-bold ph-plus-circle"></i> แสดงเพิ่มเติม (เหลืออีก ${(filtered.length - shown.length).toLocaleString('th-TH')} รายการ)`;
    } else {
        loadMoreWrap.classList.add('hidden');
    }

    if (isGallery) {
        grid.className = 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4';
        grid.innerHTML = shown.map(c => {
            const safeId = escapeHtml(c.id).replace(/'/g, "\\'");
            const gr = formatGradeRoom(c);
            const hasCertNo = Boolean(String(c.certNo || '').trim());
            const hideName = isRandomFileName(c.recipientName) || currentActivityDuplicateNames.has(String(c.recipientName || '').trim());
            const thumbUrl = getDriveThumbUrl(c.fileId, 'w800');
            const isSaved = typeof isCertSavedByUser === 'function' ? isCertSavedByUser(c.id) : false;

            return `
                <div class="bg-white rounded-[22px] border border-gray-100 shadow-sm hover:shadow-md overflow-hidden flex flex-col transition-all">
                    <div onclick="openPreviewModal('${safeId}')" class="aspect-[1.414/1] bg-gray-100 relative overflow-hidden cursor-pointer group">
                        <img src="${escapeHtml(thumbUrl)}" alt="ตัวอย่างเกียรติบัตร" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" onerror="this.src='https://placehold.co/600x420/f1f5f9/94a3b8?text=Certificate'">
                        <button type="button" onclick="toggleSaveCertToPortfolio('${safeId}', event)" title="${isSaved ? 'นำออกจากแฟ้มของฉัน' : 'เก็บเข้าแฟ้มของฉัน'}" class="absolute top-2.5 right-2.5 w-8 h-8 rounded-full ${isSaved ? 'bg-[#d91b42] text-white' : 'bg-white/90 hover:bg-white text-gray-600 hover:text-[#d91b42]'} shadow-sm flex items-center justify-center transition-colors">
                            <i class="${isSaved ? 'ph-fill' : 'ph-bold'} ph-bookmark-simple text-sm"></i>
                        </button>
                        <span class="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-[10px] font-bold inline-flex items-center gap-1">
                            <i class="ph-bold ph-magnifying-glass-plus"></i> ขยายดู
                        </span>
                    </div>
                    <div class="p-3.5 flex flex-col justify-between flex-1 gap-2.5">
                        <div class="space-y-1">
                            ${!hideName ? `<p class="text-xs sm:text-sm font-extrabold text-gray-900 line-clamp-1">${escapeHtml(c.recipientName)}</p>` : ''}
                            <div class="flex flex-wrap items-center gap-1.5">
                                ${hasCertNo ? `<span class="cert-code px-2.5 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold">KM ${escapeHtml(c.certNo)}</span>` : ''}
                                ${gr ? `<span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold">${escapeHtml(gr)}</span>` : ''}
                                ${c.award ? `<span class="text-[11px] font-bold text-amber-700 inline-flex items-center gap-1"><i class="ph-fill ph-medal"></i> ${escapeHtml(c.award)}</span>` : ''}
                            </div>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" onclick="openPreviewModal('${safeId}')" class="py-2 px-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center gap-1 transition-colors">
                                <i class="ph-bold ph-eye"></i> ขยายดู
                            </button>
                            <a href="${escapeHtml(getDriveDownloadUrl(c.fileId))}" target="_blank" rel="noopener" class="py-2 px-2.5 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm transition-colors">
                                <i class="ph-bold ph-download-simple"></i> โหลด
                            </a>
                        </div>
                    </div>
                </div>`;
        }).join('');
    } else if (hasBothLevels && currentDetailLevelFilter === 'all') {
        const juniorShown = shown.filter(c => detectEducationLevel(c) === 'junior');
        const seniorShown = shown.filter(c => detectEducationLevel(c) === 'senior');
        const otherShown = shown.filter(c => !detectEducationLevel(c));

        const renderSection = (title, iconCls, badgeCls, items) => {
            if (items.length === 0) return '';
            return `
                <div class="space-y-3">
                    <div class="flex items-center gap-2 px-1">
                        <span class="w-7 h-7 rounded-xl ${badgeCls} flex items-center justify-center shrink-0">
                            <i class="${iconCls} text-sm"></i>
                        </span>
                        <h3 class="text-sm font-extrabold text-gray-900">${title}</h3>
                        <span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold">${items.length} รายการ</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        ${items.map(c => buildCertCardHTML(c, act, false)).join('')}
                    </div>
                </div>`;
        };

        grid.className = 'space-y-6';
        grid.innerHTML =
            renderSection('ระดับชั้นมัธยมศึกษาตอนต้น (ม.1 – ม.3)', 'ph-fill ph-student', 'bg-blue-50 text-blue-600', juniorShown) +
            renderSection('ระดับชั้นมัธยมศึกษาตอนปลาย (ม.4 – ม.6)', 'ph-fill ph-graduation-cap', 'bg-red-50 text-[#d91b42]', seniorShown) +
            renderSection('รายการอื่นๆ', 'ph-fill ph-certificate', 'bg-gray-100 text-gray-600', otherShown);
    } else {
        grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-4';
        grid.innerHTML = shown.map(c => buildCertCardHTML(c, act, false)).join('');
    }
}

// ================= SHARE ACTIVITY & QR CODE =================

function openShareActivityModal() {
    if (!currentActivityDetail) return;
    const act = currentActivityDetail;
    const url = new URL(window.location.href);
    url.searchParams.set('act', act.id);
    const shareUrl = url.toString();

    document.getElementById('share-act-title').textContent = act.name || '';
    document.getElementById('share-act-year').textContent = `ปีการศึกษา ${act.year || '-'}`;
    document.getElementById('share-link-input').value = shareUrl;

    const qrBox = document.getElementById('share-qr-box');
    qrBox.innerHTML = '';
    try {
        new QRCode(qrBox, {
            text: shareUrl,
            width: 180,
            height: 180,
            colorDark: '#1e293b',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.M
        });
    } catch (e) {
        qrBox.innerHTML = '<p class="text-xs text-gray-400">ไม่สามารถสร้าง QR Code ได้</p>';
    }

    document.getElementById('modal-share-activity').classList.remove('hidden');
}

function copyShareLink() {
    const input = document.getElementById('share-link-input');
    input.select();
    input.setSelectionRange(0, 99999);
    try {
        document.execCommand('copy');
        showToast('คัดลอกลิงก์กิจกรรมเรียบร้อยแล้ว', 'success');
    } catch (e) {
        showToast('กรุณาคัดลอกลิงก์จากช่องข้อความ', 'info');
    }
}

function downloadActivityQR() {
    const qrBox = document.getElementById('share-qr-box');
    const canvas = qrBox.querySelector('canvas');
    const img = qrBox.querySelector('img');
    let dataUrl = '';
    if (canvas) dataUrl = canvas.toDataURL('image/png');
    else if (img && img.src) dataUrl = img.src;

    if (!dataUrl) {
        showToast('ไม่พบรูป QR Code สำหรับบันทึก', 'error');
        return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `QR_${(currentActivityDetail && currentActivityDetail.name) || 'activity'}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('กำลังบันทึก QR Code...', 'success');
}

async function nativeShareActivity() {
    const shareUrl = document.getElementById('share-link-input').value;
    const title = (currentActivityDetail && currentActivityDetail.name) || 'คลังเกียรติบัตรออนไลน์';
    if (navigator.share) {
        try {
            await navigator.share({ title, text: `ดาวน์โหลดเกียรติบัตร: ${title}`, url: shareUrl });
        } catch (e) {}
    } else {
        copyShareLink();
    }
}

// ================= TAB 3: VERIFY CERTIFICATE =================

function copyCertVerifyLink(certNo) {
    const cleanNo = String(certNo || '').trim();
    if (!cleanNo) return;
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('verify', cleanNo);
    const link = url.toString();

    const ta = document.createElement('textarea');
    ta.value = link;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast('คัดลอกลิงก์ยืนยันเกียรติบัตรเรียบร้อยแล้ว', 'success');
    } catch (e) {
        showToast('ไม่สามารถคัดลอกลิงก์ได้', 'error');
    }
    ta.remove();
}

async function handleVerifyCert(e) {
    e.preventDefault();
    const input = document.getElementById('verify-certno-input');
    const certNo = String(input.value || '').trim();
    if (!certNo) return;
    await runVerifyCert(certNo);
}

async function runVerifyCert(certNo) {
    const btn = document.getElementById('btn-verify-submit');
    const box = document.getElementById('verify-result-box');
    btn.disabled = true;
    btn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i> กำลังตรวจ...`;

    try {
        const res = await apiGet({ action: 'verify', certNo });
        if (!res || !res.success) {
            throw new Error((res && res.error) || 'ตรวจสอบไม่สำเร็จ');
        }

        if (res.status === 'not_found') {
            box.innerHTML = `
                <div class="bg-white rounded-[24px] border border-red-100 p-6 text-center animate-fade-in">
                    <div class="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-3">
                        <i class="ph-fill ph-x-circle text-3xl"></i>
                    </div>
                    <h4 class="text-base font-extrabold text-gray-900 mb-1">ไม่พบเลขที่เกียรติบัตรนี้ในระบบ</h4>
                    <p class="text-xs text-gray-500">กรุณาตรวจสอบตัวเลขและปี พ.ศ. ให้ถูกต้อง เช่น <span class="cert-code font-bold">XXXX/2569</span></p>
                </div>`;
        } else {
            const c = res.certificate || {};
            const isValid = res.status === 'published';
            const isSuspended = res.status === 'suspended';
            const headerBg = isValid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : (isSuspended ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-red-50 border-red-200 text-red-900');
            const iconWrap = isValid
                ? 'bg-emerald-500 text-white'
                : (isSuspended ? 'bg-amber-500 text-white' : 'bg-red-500 text-white');
            const statusTitle = isValid
                ? 'เกียรติบัตรฉบับนี้มีผลใช้งาน'
                : (isSuspended ? 'เกียรติบัตรฉบับนี้ถูกระงับชั่วคราว' : 'เกียรติบัตรฉบับนี้ถูกยกเลิก');
            const statusSub = isValid
                ? 'ยืนยันความถูกต้อง พบข้อมูลในระบบคลังเกียรติบัตรโรงเรียนคำม่วง'
                : (isSuspended ? 'กรุณาติดต่อผู้ดูแลระบบหรือหน่วยงานที่เกี่ยวข้อง' : 'เอกสารฉบับนี้ไม่มีผลใช้งานในระบบแล้ว');
            const displayDate = formatThaiDateDisplay(c.issueDate) || '-';

            box.innerHTML = `
                <div class="bg-white rounded-[24px] border ${isValid ? 'border-emerald-200' : (isSuspended ? 'border-amber-200' : 'border-red-200')} shadow-sm overflow-hidden animate-fade-in">
                    <div class="${headerBg} border-b px-5 py-4 flex items-center gap-3">
                        <div class="w-10 h-10 rounded-full ${iconWrap} flex items-center justify-center shrink-0 shadow-sm">
                            <i class="ph-fill ${isValid ? 'ph-seal-check' : 'ph-warning-circle'} text-2xl"></i>
                        </div>
                        <div class="min-w-0">
                            <h4 class="text-sm sm:text-base font-extrabold leading-tight">${statusTitle}</h4>
                            <p class="text-[11px] sm:text-xs opacity-80 mt-0.5">${statusSub}</p>
                        </div>
                    </div>

                    <div class="px-5 py-2 divide-y divide-gray-100 text-xs sm:text-sm">
                        <div class="py-3 flex items-start justify-between gap-4">
                            <span class="text-gray-500 font-medium shrink-0">รหัสเกียรติบัตร</span>
                            <span class="cert-code font-extrabold text-[#d91b42] text-right">${c.certNo ? `KM ${escapeHtml(c.certNo)}` : '-'}</span>
                        </div>
                        <div class="py-3 flex items-start justify-between gap-4">
                            <span class="text-gray-500 font-medium shrink-0">ผู้ได้รับเกียรติบัตร</span>
                            <span class="font-extrabold text-gray-900 text-right">${escapeHtml(c.recipientName || '-')}</span>
                        </div>
                        <div class="py-3 flex items-start justify-between gap-4">
                            <span class="text-gray-500 font-medium shrink-0">กิจกรรม</span>
                            <span class="font-bold text-gray-900 text-right">${escapeHtml(c.activityName || '-')}</span>
                        </div>
                        <div class="py-3 flex items-start justify-between gap-4">
                            <span class="text-gray-500 font-medium shrink-0">รางวัล / ประเภท</span>
                            <span class="font-bold text-gray-800 text-right">${escapeHtml(c.award || '-')}</span>
                        </div>
                        <div class="py-3 flex items-start justify-between gap-4">
                            <span class="text-gray-500 font-medium shrink-0">ปีการศึกษา</span>
                            <span class="font-bold text-gray-800 text-right">${escapeHtml(c.year || '-')}</span>
                        </div>
                        <div class="py-3 flex items-start justify-between gap-4">
                            <span class="text-gray-500 font-medium shrink-0">วันที่ออกเกียรติบัตร</span>
                            <span class="font-bold text-gray-800 text-right">${escapeHtml(displayDate)}</span>
                        </div>
                    </div>

                    ${c.fileId ? `
                        <div class="px-5 py-4 bg-gray-50/70 border-t border-gray-100 flex flex-wrap items-center justify-end gap-2">
                            ${c.certNo ? `
                                <button type="button" onclick="copyCertVerifyLink('${escapeHtml(c.certNo).replace(/'/g, "\\'")}')" class="px-4 py-2.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors">
                                    <i class="ph-bold ph-link"></i> คัดลอกลิงก์ยืนยันใบนี้
                                </button>` : ''}
                            <a href="${escapeHtml(getDriveDownloadUrl(c.fileId))}" target="_blank" rel="noopener" class="px-5 py-2.5 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors">
                                <i class="ph-bold ph-download-simple"></i> ดาวน์โหลดเกียรติบัตรฉบับนี้
                            </a>
                        </div>` : ''}
                </div>`;
        }
    } catch (err) {
        showToast(err.message || 'เกิดข้อผิดพลาดในการตรวจสอบ', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="ph-bold ph-magnifying-glass"></i> ตรวจสอบ`;
    }
}

// ================= CONTACT MODAL =================

function resolveLineUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    if (val.startsWith('@')) return `https://line.me/R/ti/p/${encodeURIComponent(val)}`;
    return `https://line.me/ti/p/~${encodeURIComponent(val)}`;
}

function openSubmitCertModal() {
    const lineBtn = document.getElementById('contact-line-btn');
    const lineBtnText = document.getElementById('contact-line-btn-text');
    const fbBtn = document.getElementById('contact-fb-btn');
    const noteBox = document.getElementById('contact-note-box');
    const noteText = document.getElementById('contact-note-text');

    const rawLine = String(contactSettings.line || '').trim();
    const lineUrl = resolveLineUrl(rawLine);
    if (lineBtn) {
        lineBtn.href = lineUrl || '#';
        if (lineBtnText) {
            const showId = rawLine && !/^https?:\/\//i.test(rawLine) ? ` (${rawLine})` : '';
            lineBtnText.textContent = `ทัก LINE ส่งข้อมูลให้สภานักเรียน${showId}`;
        }
    }

    const fbUrl = String(contactSettings.fb || '').trim();
    if (fbBtn) {
        if (fbUrl) {
            fbBtn.href = fbUrl;
            fbBtn.classList.remove('hidden');
        } else {
            fbBtn.classList.add('hidden');
        }
    }

    const note = String(contactSettings.note || '').trim();
    if (noteBox && noteText) {
        if (note) {
            noteText.textContent = note;
            noteBox.classList.remove('hidden');
        } else {
            noteBox.classList.add('hidden');
        }
    }

    document.getElementById('modal-submit-cert').classList.remove('hidden');
}

function handleContactLinkClick(e, channel) {
    const url = channel === 'line' ? resolveLineUrl(contactSettings.line) : String(contactSettings.fb || '').trim();
    if (!url) {
        e.preventDefault();
        showToast('ผู้ดูแลระบบยังไม่ได้ตั้งค่าช่องทางติดต่อนี้ในหน้า Admin', 'info');
        return false;
    }
    return true;
}

function copySubmitTemplate() {
    const template = [
        'ขอส่งเกียรติบัตรลงระบบคลังเกียรติบัตรออนไลน์',
        '1. ชื่อกิจกรรม: ',
        '2. ปีการศึกษา: ',
        '3. ผู้ดูแล / กลุ่มสาระฯ / หน่วยงาน: ',
        '4. วันที่ออกเกียรติบัตร (ถ้ามี): ',
        '5. ลิงก์ Google Drive: '
    ].join('\n');

    const ta = document.createElement('textarea');
    ta.value = template;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast('คัดลอกแบบฟอร์มข้อความแล้ว นำไปวางในแชตได้เลย', 'success');
    } catch (err) {
        showToast('ไม่สามารถคัดลอกข้อความได้', 'error');
    }
    ta.remove();
}
