/**
 * =====================================================================
 * js/admin-ai.js - ระบบ Gemini AI อ่านชื่อจากรูปเกียรติบัตร (Lazy Load)
 * =====================================================================
 */

let _adminAiMounted = false;

window.mountAdminAiUI = function mountAdminAiUI() {
    if (_adminAiMounted) return;
    const wrap = document.createElement('div');
    wrap.id = 'admin-ai-modals-root';
    wrap.innerHTML = `
    <!-- Modal: Gemini API Key -->
    <div id="modal-ai-key" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[120] hidden flex items-center justify-center p-4">
        <div class="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div class="flex justify-between items-center mb-3">
                <h3 class="text-base font-extrabold text-gray-900 flex items-center gap-1.5">
                    <i class="ph-fill ph-sparkle text-purple-600"></i> ตั้งค่า Gemini API Key
                </h3>
                <button type="button" onclick="document.getElementById('modal-ai-key').classList.add('hidden')" class="text-gray-400 hover:text-gray-600 bg-gray-100 rounded-full p-1.5">
                    <i class="ph-bold ph-x"></i>
                </button>
            </div>
            <p class="text-xs text-gray-500 leading-relaxed mb-4">
                วาง API Key จาก Google AI Studio เพื่อเปิดใช้งานฟีเจอร์ AI อ่านชื่อ-นามสกุลและเลขที่จากไฟล์เกียรติบัตรอัตโนมัติ
            </p>
            <form onsubmit="handleSaveGeminiKey(event)" class="space-y-3">
                <input type="password" id="input-gemini-key" placeholder="AIzaSy..." class="font-mono w-full border border-gray-200 rounded-xl py-2.5 px-3 text-xs bg-gray-50 focus:bg-white focus:outline-none focus:border-purple-600">
                <div class="flex items-center justify-between gap-2 pt-1">
                    <button type="button" onclick="handleClearGeminiKey()" class="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">ลบ Key เดิม</button>
                    <button type="submit" id="btn-save-gemini-key" class="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold">บันทึก Key</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal: AI Uncertain Name Review -->
    <div id="modal-ai-review" class="fixed inset-0 bg-black/70 backdrop-blur-sm z-[125] hidden flex items-center justify-center p-3 sm:p-4">
        <div class="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div class="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
                <h3 class="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-1.5">
                    <i class="ph-fill ph-sparkle text-purple-600"></i> ช่วย AI ตรวจสอบชื่อที่ไม่มั่นใจ
                </h3>
                <span id="ai-review-reason" class="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full"></span>
            </div>
            <div class="p-4 overflow-y-auto space-y-3 flex-1 bg-gray-50">
                <div class="bg-white rounded-2xl border border-gray-200 p-2 flex items-center justify-center">
                    <img id="ai-review-img" src="" alt="ภาพเกียรติบัตร" class="max-h-[42vh] rounded-xl object-contain">
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ชื่อผู้ได้รับเกียรติบัตร</label>
                        <input type="text" id="ai-review-name" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">เลขที่ (ไม่ต้องพิมพ์ KM)</label>
                        <input type="text" id="ai-review-certno" class="cert-code w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-white">
                    </div>
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 mb-1">สอน AI เพิ่มสำหรับใบถัดไป (ไม่บังคับ)</label>
                    <input type="text" id="ai-review-hint" placeholder="เช่น ฟอนต์นี้ตัว น กับ ณ คล้ายกัน" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-white">
                </div>
            </div>
            <div class="px-5 py-3.5 border-t border-gray-100 bg-white flex items-center justify-between gap-2">
                <button type="button" id="btn-ai-review-skip" class="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold">ข้ามใบนี้</button>
                <button type="button" id="btn-ai-review-save" class="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold">บันทึกและไปใบถัดไป</button>
            </div>
        </div>
    </div>`;

    document.body.appendChild(wrap);
    _adminAiMounted = true;
    updateAiKeyStatusUI();
};

function updateAiKeyStatusUI() {
    const btn = document.getElementById('btn-ai-key-status');
    if (!btn) return;
    if (hasGeminiKey) {
        btn.className = 'w-full py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors';
        btn.innerHTML = `<i class="ph-fill ph-sparkle"></i> AI พร้อมใช้`;
    } else {
        btn.className = 'w-full py-2.5 px-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors';
        btn.innerHTML = `<i class="ph-fill ph-sparkle"></i> ตั้งค่า AI`;
    }
}

function openAiKeyModal() {
    document.getElementById('input-gemini-key').value = '';
    document.getElementById('modal-ai-key').classList.remove('hidden');
}

async function handleSaveGeminiKey(e) {
    e.preventDefault();
    const apiKey = document.getElementById('input-gemini-key').value.trim();
    if (!apiKey) {
        showToast('กรุณากรอก Gemini API Key', 'error');
        return;
    }
    const btn = document.getElementById('btn-save-gemini-key');
    btn.disabled = true;
    try {
        const res = await apiPost({ action: 'saveGeminiKey', token: adminToken, data: { apiKey } });
        if (!res || !res.success) throw new Error((res && res.error) || 'บันทึกไม่สำเร็จ');
        hasGeminiKey = Boolean(res.hasGeminiKey);
        updateAiKeyStatusUI();
        document.getElementById('modal-ai-key').classList.add('hidden');
        showToast(res.message || 'บันทึก API Key แล้ว', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

async function handleClearGeminiKey() {
    try {
        const res = await apiPost({ action: 'saveGeminiKey', token: adminToken, data: { apiKey: '' } });
        if (!res || !res.success) throw new Error((res && res.error) || 'ลบไม่สำเร็จ');
        hasGeminiKey = Boolean(res.hasGeminiKey);
        updateAiKeyStatusUI();
        document.getElementById('modal-ai-key').classList.add('hidden');
        showToast(res.message || 'ลบ API Key แล้ว', 'info');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openAiReviewModal(fileId, suggestedName, suggestedNo, reason) {
    return new Promise(resolve => {
        const modal = document.getElementById('modal-ai-review');
        const img = document.getElementById('ai-review-img');
        const nameInp = document.getElementById('ai-review-name');
        const noInp = document.getElementById('ai-review-certno');
        const hintInp = document.getElementById('ai-review-hint');
        const reasonEl = document.getElementById('ai-review-reason');
        const skipBtn = document.getElementById('btn-ai-review-skip');
        const saveBtn = document.getElementById('btn-ai-review-save');

        img.src = getDriveThumbUrl(fileId, 'w1000');
        nameInp.value = suggestedName || '';
        noInp.value = suggestedNo || '';
        hintInp.value = '';
        reasonEl.textContent = reason || 'กรุณาช่วยตรวจสอบ';
        modal.classList.remove('hidden');

        function done(val) {
            modal.classList.add('hidden');
            skipBtn.onclick = null;
            saveBtn.onclick = null;
            resolve(val);
        }

        skipBtn.onclick = () => done(null);
        saveBtn.onclick = () => done({
            recipientName: nameInp.value.trim(),
            certNo: noInp.value.trim(),
            hint: hintInp.value.trim()
        });
    });
}

function abortAiBulkExtract() {
    aiScanAborted = true;
}

async function startAiBulkExtract() {
    if (isAiScanning) return;
    if (!hasGeminiKey) {
        openAiKeyModal();
        showToast('กรุณาตั้งค่า Gemini API Key ก่อนใช้งาน', 'info');
        return;
    }

    const ids = Array.from(selectedCertIds);
    if (ids.length === 0) return;

    const includeCertNo = document.getElementById('ai-include-certno').checked;
    const confirmUncertain = document.getElementById('ai-confirm-uncertain').checked;
    const progressBox = document.getElementById('ai-progress-box');
    const progressText = document.getElementById('ai-progress-text');
    const progressBar = document.getElementById('ai-progress-bar');

    isAiScanning = true;
    aiScanAborted = false;
    progressBox.classList.remove('hidden');

    let successCount = 0;
    for (let i = 0; i < ids.length; i++) {
        if (aiScanAborted) break;
        const pct = Math.round(((i + 1) / ids.length) * 100);
        progressText.textContent = `กำลังให้ AI อ่านใบที่ ${i + 1} / ${ids.length}...`;
        progressBar.style.width = `${pct}%`;

        try {
            const res = await apiPost({
                action: 'aiExtractCertName',
                token: adminToken,
                data: {
                    id: ids[i],
                    includeCertNo,
                    confirmUncertain,
                    hints: aiSessionHints.slice(-5)
                }
            });

            if (!res || !res.success) {
                if (res && res.needApiKey) {
                    openAiKeyModal();
                    showToast(res.error || 'API Key ไม่ถูกต้อง', 'error');
                    break;
                }
                showToast((res && res.error) || 'AI อ่านใบนี้ไม่สำเร็จ', 'error');
                continue;
            }

            if (res.needsReview) {
                const reviewed = await openAiReviewModal(res.fileId, res.recipientName, res.certNo, res.uncertainReason);
                if (reviewed && (reviewed.recipientName || reviewed.certNo)) {
                    if (reviewed.hint) aiSessionHints.push(reviewed.hint);
                    const patch = { id: ids[i] };
                    if (reviewed.recipientName) patch.recipientName = reviewed.recipientName;
                    if (includeCertNo && reviewed.certNo) patch.certNo = reviewed.certNo;
                    await apiPost({ action: 'bulkUpdateCertificates', token: adminToken, data: { items: [patch] } });
                    successCount++;
                }
            } else if (!res.skipped) {
                successCount++;
            }
        } catch (err) {
            showToast(err.message || 'เกิดข้อผิดพลาดระหว่างอ่านชื่อ', 'error');
        }
    }

    isAiScanning = false;
    progressBox.classList.add('hidden');
    showToast(`AI อ่านและอัปเดตสำเร็จ ${successCount} รายการ`, 'success');
    loadAdminData();
}
