/**
 * =====================================================================
 * js/timetable.js - หน้าต่างดูตารางเรียนรายห้อง + นำเข้าจาก Google Drive (Lazy Load)
 * =====================================================================
 */

const TIMETABLE_CACHE_KEY = 'kmsc_timetable_cache_v1';
const TIMETABLE_MY_ROOM_KEY = 'kmsc_my_timetable_room';

let _timetableMounted = false;
let timetableList = [];
let timetableTerm = '';
let selectedTimetableGrade = '';
let selectedTimetableId = '';
let timetableAdminPanelOpen = false;

window.showTimetableModal = function showTimetableModal() {
    mountTimetableUI();
    document.getElementById('modal-timetable').classList.remove('hidden');

    const adminToggleBtn = document.getElementById('btn-timetable-admin-toggle');
    if (adminToggleBtn) {
        adminToggleBtn.classList.toggle('hidden', !adminToken);
    }

    timetableAdminPanelOpen = false;
    const adminPanel = document.getElementById('timetable-admin-panel');
    if (adminPanel) adminPanel.classList.add('hidden');

    loadTimetableData();
};

function mountTimetableUI() {
    if (_timetableMounted) return;
    const wrap = document.createElement('div');
    wrap.id = 'timetable-modal-root';
    wrap.innerHTML = `
    <div id="modal-timetable" class="fixed inset-0 bg-black/65 backdrop-blur-sm z-[115] hidden flex items-center justify-center p-2.5 sm:p-4">
        <div class="bg-white rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-fade-in">
            <!-- Header -->
            <div class="px-4 sm:px-5 py-3.5 border-b border-gray-100 bg-gradient-to-r from-red-50/70 to-white flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#d91b42] text-white flex items-center justify-center shrink-0 shadow-sm">
                        <i class="ph-fill ph-calendar-blank text-lg sm:text-xl"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <h3 class="text-sm sm:text-base font-extrabold text-gray-900 leading-tight">ตารางเรียน</h3>
                            <span id="timetable-term-badge" class="hidden px-2 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold"></span>
                        </div>
                        <p class="text-[11px] text-gray-500 truncate">โรงเรียนคำม่วง • เลือกระดับชั้นและห้องเรียนเพื่อดูตาราง</p>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" id="btn-timetable-admin-toggle" onclick="toggleTimetableAdminPanel()" class="hidden px-2.5 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white text-[11px] font-bold flex items-center gap-1 transition-colors" title="นำเข้าตารางเรียนจาก Google Drive">
                        <i class="ph-bold ph-google-drive-logo"></i> <span class="hidden sm:inline">อัปเดตตาราง</span>
                    </button>
                    <button type="button" onclick="closeTimetableModal()" class="text-gray-400 hover:text-gray-700 bg-white border border-gray-200 rounded-full p-1.5">
                        <i class="ph-bold ph-x"></i>
                    </button>
                </div>
            </div>

            <!-- Admin Import Panel (แสดงเฉพาะตอนแอดมินกดปุ่มอัปเดตตาราง) -->
            <div id="timetable-admin-panel" class="hidden px-4 sm:px-5 py-4 bg-amber-50/70 border-b border-amber-200 space-y-3">
                <div class="flex items-center justify-between gap-2">
                    <p class="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                        <i class="ph-fill ph-google-drive-logo text-emerald-600 text-base"></i> นำเข้าตารางเรียนจากโฟลเดอร์ Google Drive (สำหรับแอดมิน)
                    </p>
                    <button type="button" onclick="toggleTimetableAdminPanel()" class="text-[11px] font-bold text-gray-500 hover:text-gray-800">ซ่อน</button>
                </div>
                <form onsubmit="handleImportTimetableFolder(event)" class="space-y-2.5">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input type="text" id="tt-import-term" placeholder="ภาคเรียน เช่น 2/2569" class="sm:col-span-4 bg-white border border-gray-200 rounded-xl py-2 px-3 text-xs focus:outline-none focus:border-[#d91b42]">
                        <input type="url" id="tt-import-url" required placeholder="วางลิงก์โฟลเดอร์ Google Drive ตารางเรียน..." class="sm:col-span-8 bg-white border border-gray-200 rounded-xl py-2 px-3 text-xs focus:outline-none focus:border-[#d91b42]">
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-950 cursor-pointer">
                            <input type="checkbox" id="tt-import-replace" checked class="accent-[#d91b42]">
                            ล้างตารางเรียนเทอมเก่าออกแล้วแทนที่ด้วยชุดใหม่
                        </label>
                        <button type="submit" id="btn-tt-import-submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                            <i class="ph-bold ph-download-simple"></i> ดึงตารางเรียนจาก Drive
                        </button>
                    </div>
                </form>
                <p class="text-[10px] text-amber-900/80 leading-relaxed">
                    คำแนะนำ: ตั้งชื่อไฟล์ใน Drive เป็นชั้น/ห้อง เช่น <span class="font-mono bg-white/80 px-1 rounded">ม.5-4.jpg</span>, <span class="font-mono bg-white/80 px-1 rounded">5-4.png</span> หรือแยกโฟลเดอร์ <span class="font-mono bg-white/80 px-1 rounded">ม.1</span> ระบบจะจัดเรียงชั้นและห้องให้อัตโนมัติ
                </p>
            </div>

            <!-- Body -->
            <div class="p-4 sm:p-5 overflow-y-auto flex-1 bg-gray-50/60 space-y-3.5">
                <!-- แถบเลือกชั้นเรียน (ม.1 - ม.6) -->
                <div id="timetable-grade-pills" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"></div>

                <!-- แถบเลือกห้องเรียน -->
                <div id="timetable-room-pills" class="flex items-center gap-1.5 flex-wrap"></div>

                <!-- พื้นที่แสดงรูปตารางเรียน -->
                <div id="timetable-viewer-box" class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden min-h-[260px] flex flex-col items-center justify-center p-4 text-center">
                    <i class="ph-bold ph-spinner animate-spin text-3xl text-[#d91b42] mb-2"></i>
                    <p class="text-xs font-bold text-gray-500">กำลังโหลดข้อมูลตารางเรียน...</p>
                </div>
            </div>

            <!-- Footer Actions -->
            <div id="timetable-footer-bar" class="hidden px-4 sm:px-5 py-3 border-t border-gray-100 bg-white flex flex-wrap items-center justify-between gap-2">
                <button type="button" id="btn-tt-remember-room" onclick="saveMyTimetableRoom()" class="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1.5 transition-colors">
                    <i class="ph-bold ph-star"></i> จำเป็นห้องของฉัน
                </button>
                <div class="flex items-center gap-2">
                    <a id="btn-tt-open-full" href="#" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors">
                        <i class="ph-bold ph-arrows-out"></i> <span class="hidden sm:inline">ขยายเต็มจอ</span>
                    </a>
                    <a id="btn-tt-download" href="#" target="_blank" rel="noopener" class="px-4 py-2 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors">
                        <i class="ph-bold ph-download-simple"></i> บันทึกรูป
                    </a>
                </div>
            </div>
        </div>
    </div>`;

    document.body.appendChild(wrap);
    _timetableMounted = true;
}

function closeTimetableModal() {
    const modal = document.getElementById('modal-timetable');
    if (modal) modal.classList.add('hidden');
}

function toggleTimetableAdminPanel() {
    timetableAdminPanelOpen = !timetableAdminPanelOpen;
    const panel = document.getElementById('timetable-admin-panel');
    if (panel) panel.classList.toggle('hidden', !timetableAdminPanelOpen);
    const termInp = document.getElementById('tt-import-term');
    if (timetableAdminPanelOpen && termInp && !termInp.value && timetableTerm) {
        termInp.value = timetableTerm;
    }
}

async function loadTimetableData(forceRefresh = false) {
    let renderedFromCache = false;
    if (!forceRefresh) {
        try {
            const raw = localStorage.getItem(TIMETABLE_CACHE_KEY);
            if (raw) {
                const cached = JSON.parse(raw);
                if (cached && cached.success && Array.isArray(cached.timetables)) {
                    applyTimetablePayload(cached);
                    renderedFromCache = true;
                }
            }
        } catch (e) {}
    }

    try {
        const res = await apiGet({ action: 'timetables' });
        if (!res || !res.success) throw new Error((res && res.error) || 'โหลดตารางเรียนไม่สำเร็จ');
        try {
            localStorage.setItem(TIMETABLE_CACHE_KEY, JSON.stringify(res));
        } catch (e) {}
        applyTimetablePayload(res);
    } catch (err) {
        if (!renderedFromCache) {
            const box = document.getElementById('timetable-viewer-box');
            if (box) {
                box.innerHTML = `
                    <i class="ph-duotone ph-warning-circle text-4xl text-red-400 mb-2"></i>
                    <p class="text-sm font-bold text-gray-800 mb-1">ไม่สามารถโหลดตารางเรียนได้</p>
                    <p class="text-xs text-gray-400 mb-3">${escapeHtml(err.message || '')}</p>
                    <button type="button" onclick="loadTimetableData(true)" class="px-4 py-2 rounded-xl bg-[#d91b42] text-white text-xs font-bold">ลองใหม่</button>`;
            }
        }
    }
}

function applyTimetablePayload(res) {
    timetableList = Array.isArray(res.timetables) ? res.timetables : [];
    timetableTerm = String(res.term || '').trim();

    const termBadge = document.getElementById('timetable-term-badge');
    if (termBadge) {
        if (timetableTerm) {
            termBadge.textContent = `ภาคเรียน ${timetableTerm}`;
            termBadge.classList.remove('hidden');
        } else {
            termBadge.classList.add('hidden');
        }
    }

    if (timetableList.length === 0) {
        document.getElementById('timetable-grade-pills').innerHTML = '';
        document.getElementById('timetable-room-pills').innerHTML = '';
        document.getElementById('timetable-footer-bar').classList.add('hidden');
        document.getElementById('timetable-viewer-box').innerHTML = `
            <div class="py-6 px-4 text-center">
                <div class="w-12 h-12 rounded-2xl bg-red-50 text-[#d91b42] flex items-center justify-center mx-auto mb-3">
                    <i class="ph-duotone ph-calendar-blank text-3xl"></i>
                </div>
                <p class="text-sm font-extrabold text-gray-800 mb-1">ยังไม่มีข้อมูลตารางเรียนในระบบ</p>
                <p class="text-xs text-gray-400">${adminToken ? 'กดปุ่ม "อัปเดตตาราง" มุมขวาบนเพื่อวางลิงก์โฟลเดอร์ Google Drive ได้เลย' : 'สภานักเรียนกำลังอัปเดตตารางเรียน กรุณากลับมาตรวจสอบอีกครั้ง'}</p>
            </div>`;
        return;
    }

    // เลือกห้องเริ่มต้นอัตโนมัติ (จากห้องที่จำไว้ -> โปรไฟล์ที่ล็อกอิน -> ห้องแรก)
    if (!selectedTimetableId || !timetableList.some(t => String(t.id) === String(selectedTimetableId))) {
        const savedLabel = localStorage.getItem(TIMETABLE_MY_ROOM_KEY) || '';
        const profileLabel = currentUser ? formatGradeRoom(currentUser) : '';

        const matched =
            (savedLabel && timetableList.find(t => String(t.label) === savedLabel)) ||
            (profileLabel && timetableList.find(t => String(t.label) === profileLabel)) ||
            timetableList[0];

        if (matched) {
            selectedTimetableGrade = matched.grade || 'อื่นๆ';
            selectedTimetableId = String(matched.id);
        }
    }

    renderTimetableSelectorsAndView();
}

function selectTimetableGrade(grade) {
    selectedTimetableGrade = grade;
    const inGrade = timetableList.filter(t => (t.grade || 'อื่นๆ') === grade);
    if (inGrade.length > 0 && !inGrade.some(t => String(t.id) === String(selectedTimetableId))) {
        selectedTimetableId = String(inGrade[0].id);
    }
    renderTimetableSelectorsAndView();
}

function selectTimetableItem(id) {
    selectedTimetableId = String(id);
    renderTimetableSelectorsAndView();
}

function saveMyTimetableRoom() {
    const item = timetableList.find(t => String(t.id) === String(selectedTimetableId));
    if (!item) return;
    try {
        localStorage.setItem(TIMETABLE_MY_ROOM_KEY, item.label || '');
        showToast(`บันทึกห้อง ${item.label} เป็นห้องของคุณแล้ว ครั้งต่อไปจะเปิดให้อัตโนมัติ`, 'success');
        updateRememberRoomBtnUI(item);
    } catch (e) {}
}

function updateRememberRoomBtnUI(item) {
    const btn = document.getElementById('btn-tt-remember-room');
    if (!btn || !item) return;
    const saved = localStorage.getItem(TIMETABLE_MY_ROOM_KEY) || '';
    const isMyRoom = saved && saved === String(item.label || '');
    if (isMyRoom) {
        btn.className = 'px-3.5 py-2 rounded-xl bg-amber-400 text-amber-950 text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors';
        btn.innerHTML = `<i class="ph-fill ph-star"></i> ห้องของฉัน (${escapeHtml(item.label)})`;
    } else {
        btn.className = 'px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center gap-1.5 transition-colors';
        btn.innerHTML = `<i class="ph-bold ph-star"></i> จำเป็นห้องของฉัน`;
    }
}

function renderTimetableSelectorsAndView() {
    const gradeBox = document.getElementById('timetable-grade-pills');
    const roomBox = document.getElementById('timetable-room-pills');
    const viewerBox = document.getElementById('timetable-viewer-box');
    const footerBar = document.getElementById('timetable-footer-bar');

    const grades = Array.from(new Set(timetableList.map(t => t.grade || 'อื่นๆ')));
    if (!selectedTimetableGrade || !grades.includes(selectedTimetableGrade)) {
        selectedTimetableGrade = grades[0] || '';
    }

    gradeBox.innerHTML = grades.map(g => {
        const active = g === selectedTimetableGrade;
        const safeG = escapeHtml(g).replace(/'/g, "\\'");
        return `
            <button type="button" onclick="selectTimetableGrade('${safeG}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${active ? 'bg-[#d91b42] text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:border-red-200 hover:text-[#d91b42]'}">
                ${escapeHtml(g)}
            </button>`;
    }).join('');

    const roomsInGrade = timetableList.filter(t => (t.grade || 'อื่นๆ') === selectedTimetableGrade);
    roomBox.innerHTML = roomsInGrade.map(t => {
        const active = String(t.id) === String(selectedTimetableId);
        const safeId = escapeHtml(t.id).replace(/'/g, "\\'");
        const btnLabel = t.room ? `ห้อง ${t.room}` : (t.label || t.fileName);
        return `
            <button type="button" onclick="selectTimetableItem('${safeId}')" class="px-3 py-1 rounded-xl text-xs font-bold transition-all ${active ? 'bg-gray-900 text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'}">
                ${escapeHtml(btnLabel)}
            </button>`;
    }).join('');

    const current = timetableList.find(t => String(t.id) === String(selectedTimetableId)) || roomsInGrade[0];
    if (!current) {
        footerBar.classList.add('hidden');
        return;
    }

    footerBar.classList.remove('hidden');
    updateRememberRoomBtnUI(current);
    document.getElementById('btn-tt-open-full').href = getDriveViewUrl(current.fileId);
    document.getElementById('btn-tt-download').href = getDriveDownloadUrl(current.fileId);

    const isPdf = String(current.mimeType || '').toLowerCase().includes('pdf') ||
        String(current.fileName || '').toLowerCase().endsWith('.pdf');

    if (isPdf) {
        viewerBox.innerHTML = `
            <div class="w-full">
                <div class="px-3 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between text-xs font-extrabold text-gray-800">
                    <span>ตารางเรียน ${escapeHtml(current.label || current.fileName)}</span>
                    <span class="text-[10px] font-bold text-gray-400">PDF</span>
                </div>
                <iframe src="${escapeHtml(getDrivePreviewEmbedUrl(current.fileId))}" class="w-full h-[58vh] border-0 bg-white" allow="autoplay"></iframe>
            </div>`;
    } else {
        viewerBox.innerHTML = `
            <div class="w-full">
                <div class="px-3.5 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between text-xs font-extrabold text-gray-800">
                    <span>ตารางเรียน ${escapeHtml(current.label || current.fileName)}</span>
                    <span class="text-[10px] font-medium text-gray-400">แตะรูปเพื่อเปิดดูเต็มจอ</span>
                </div>
                <a href="${escapeHtml(getDriveViewUrl(current.fileId))}" target="_blank" rel="noopener" class="block p-2 bg-white">
                    <img src="${escapeHtml(getDriveImageUrl(current.fileId))}" alt="ตารางเรียน ${escapeHtml(current.label || '')}" class="w-full max-h-[60vh] object-contain rounded-xl mx-auto" onerror="this.onerror=null;this.src='${escapeHtml(getDriveThumbUrl(current.fileId, 'w1200'))}'">
                </a>
            </div>`;
    }
}

async function handleImportTimetableFolder(e) {
    e.preventDefault();
    if (!adminToken) {
        showToast('กรุณาเข้าสู่ระบบแอดมินก่อน', 'error');
        return;
    }

    const btn = document.getElementById('btn-tt-import-submit');
    btn.disabled = true;
    btn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i> กำลังดึงข้อมูลจาก Drive...`;

    try {
        const res = await apiPost({
            action: 'importTimetableFolder',
            token: adminToken,
            data: {
                folderUrl: document.getElementById('tt-import-url').value.trim(),
                term: document.getElementById('tt-import-term').value.trim(),
                replaceOld: document.getElementById('tt-import-replace').checked
            }
        });
        if (!res || !res.success) throw new Error((res && res.error) || 'นำเข้าตารางเรียนไม่สำเร็จ');
        showToast(res.message || 'นำเข้าตารางเรียนเรียบร้อยแล้ว', 'success');
        document.getElementById('tt-import-url').value = '';
        timetableAdminPanelOpen = false;
        document.getElementById('timetable-admin-panel').classList.add('hidden');
        selectedTimetableId = '';
        await loadTimetableData(true);
    } catch (err) {
        showToast(err.message || 'นำเข้าตารางเรียนไม่สำเร็จ', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="ph-bold ph-download-simple"></i> ดึงตารางเรียนจาก Drive`;
    }
}
