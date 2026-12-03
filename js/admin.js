/**
 * =====================================================================
 * js/admin.js - ระบบจัดการหลังบ้านทั้งหมด (โหลดเฉพาะเมื่อเข้าหน้า Admin)
 * =====================================================================
 */

let _adminUiMounted = false;
let pendingActCoverData = null;
let adminEmailItems = [];

// ================= MOUNT ADMIN HTML ON DEMAND =================

window.mountAdminUI = function mountAdminUI() {
    if (_adminUiMounted) return;
    const root = document.getElementById('admin-mount-root');
    if (!root) return;

    root.innerHTML = `
    <main id="admin-view" class="hidden flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-4 py-5 animate-fade-in">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
                <h2 class="text-lg sm:text-xl font-extrabold text-gray-900 flex items-center gap-2">
                    <i class="ph-fill ph-gear-six text-[#d91b42]"></i> ระบบจัดการหลังบ้าน (Admin)
                </h2>
                <p id="admin-welcome-text" class="text-xs text-gray-500">ผู้ดูแลระบบ</p>
            </div>
            <button type="button" onclick="loadAdminData()" class="px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold flex items-center gap-1.5 shadow-sm">
                <i class="ph-bold ph-arrows-clockwise"></i> รีเฟรชข้อมูล
            </button>
        </div>

        <!-- Admin Tabs -->
        <nav class="flex items-center gap-4 sm:gap-6 border-b border-gray-200 mb-5 overflow-x-auto no-scrollbar">
            <button type="button" id="admintab-dashboard" onclick="switchAdminTab('dashboard')" class="admin-tab-active pb-2.5 text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap">
                <i class="ph-bold ph-chart-bar"></i> ภาพรวม
            </button>
            <button type="button" id="admintab-activities" onclick="switchAdminTab('activities')" class="admin-tab-inactive pb-2.5 text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap">
                <i class="ph-bold ph-folder-notch"></i> จัดการกิจกรรม
            </button>
            <button type="button" id="admintab-upload" onclick="switchAdminTab('upload')" class="admin-tab-inactive pb-2.5 text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap">
                <i class="ph-bold ph-cloud-arrow-up"></i> อัปโหลด / นำเข้า Drive
            </button>
            <button type="button" id="admintab-certs" onclick="switchAdminTab('certs')" class="admin-tab-inactive pb-2.5 text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap">
                <i class="ph-bold ph-certificate"></i> จัดการรายการเกียรติบัตร
            </button>
        </nav>

        <!-- ADMIN TAB 1: DASHBOARD & SETTINGS -->
        <section id="admin-sec-dashboard" class="space-y-5">
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                    <p class="text-[11px] text-gray-500 font-medium mb-1">กิจกรรมทั้งหมด</p>
                    <p id="stat-total-acts" class="text-2xl font-extrabold text-gray-900">0</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                    <p class="text-[11px] text-gray-500 font-medium mb-1">เกียรติบัตรทั้งหมด</p>
                    <p id="stat-total-certs" class="text-2xl font-extrabold text-[#d91b42]">0</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                    <p class="text-[11px] text-gray-500 font-medium mb-1">เผยแพร่แล้ว</p>
                    <p id="stat-pub-certs" class="text-2xl font-extrabold text-emerald-600">0</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                    <p class="text-[11px] text-gray-500 font-medium mb-1">ผู้เข้าชมทั้งหมด</p>
                    <p id="stat-total-visits" class="text-2xl font-extrabold text-blue-600">0</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm col-span-2 sm:col-span-1">
                    <p class="text-[11px] text-gray-500 font-medium mb-1">เข้าชมวันนี้</p>
                    <p id="stat-today-visits" class="text-2xl font-extrabold text-amber-600">0</p>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <!-- Contact Settings -->
                <form onsubmit="handleSaveContactSettings(event)" class="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-3">
                    <h3 class="text-sm font-extrabold text-gray-900 flex items-center gap-1.5">
                        <i class="ph-fill ph-chat-circle-dots text-[#06C755] text-lg"></i> ช่องทางติดต่อส่งเกียรติบัตร (สำหรับครู)
                    </h3>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">LINE ID หรือ ลิงก์ LINE</label>
                        <input type="text" id="setting-contact-line" placeholder="เช่น @kmsc หรือ https://line.me/..." class="w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ลิงก์เพจ Facebook / Messenger (ไม่บังคับ)</label>
                        <input type="url" id="setting-contact-fb" placeholder="https://m.me/..." class="w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">หมายเหตุเพิ่มเติม (ไม่บังคับ)</label>
                        <input type="text" id="setting-contact-note" placeholder="เช่น ส่งไฟล์ได้ทุกวันจันทร์-ศุกร์" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                    </div>
                    <div class="flex justify-end">
                        <button type="submit" id="btn-save-contact" class="px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold">บันทึกช่องทางติดต่อ</button>
                    </div>
                </form>

                <!-- Google Sign-In & Admin Emails Settings -->
                <form onsubmit="handleSaveGoogleSettings(event)" class="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-3.5">
                    <h3 class="text-sm font-extrabold text-gray-900 flex items-center gap-1.5">
                        <i class="ph-fill ph-google-logo text-[#d91b42] text-lg"></i> ตั้งค่าเข้าสู่ระบบด้วย Google & อีเมลแอดมิน
                    </h3>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">Google OAuth Client ID</label>
                        <input type="text" id="setting-google-client-id" placeholder="xxxx.apps.googleusercontent.com" class="font-mono w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                    </div>
                    <div>
                        <div class="flex items-center justify-between mb-1.5">
                            <label class="block text-xs font-bold text-gray-600">รายชื่ออีเมลแอดมิน</label>
                            <span id="admin-emails-count" class="text-[11px] font-bold text-gray-400">0 อีเมล</span>
                        </div>

                        <!-- ช่องพิมพ์เพิ่มอีเมลทีละคน -->
                        <div class="flex items-center gap-2 mb-2.5">
                            <div class="relative flex-1">
                                <i class="ph ph-envelope-simple absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none"></i>
                                <input type="email" id="new-admin-email-input" onkeydown="onNewAdminEmailKeydown(event)" placeholder="พิมพ์อีเมลแล้วกด + เพิ่ม..." class="w-full border border-gray-200 rounded-xl py-2 pl-9 pr-3 text-xs bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                            </div>
                            <button type="button" onclick="addAdminEmailItem()" class="px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1 shrink-0 transition-colors">
                                <i class="ph-bold ph-plus"></i> เพิ่มอีเมล
                            </button>
                        </div>

                        <!-- รายการอีเมลที่เพิ่มไว้ -->
                        <div id="admin-emails-list" class="space-y-1.5 max-h-44 overflow-y-auto pr-0.5"></div>
                    </div>
                    <div class="flex justify-end pt-1">
                        <button type="submit" id="btn-save-google" class="px-4 py-2 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                            <i class="ph-bold ph-floppy-disk"></i> บันทึกการตั้งค่า Google
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <!-- ADMIN TAB 2: ACTIVITIES -->
        <section id="admin-sec-activities" class="hidden space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <p class="text-xs text-gray-500">ปักหมุดหรือกดลูกศรขึ้น/ลงเพื่อจัดลำดับการแสดงผลในหน้าแรก (ตั้งค่าวันที่เริ่มต้นในแต่ละกิจกรรมได้)</p>
                <button type="button" onclick="openActivityModal()" class="px-4 py-2.5 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                    <i class="ph-bold ph-plus"></i> เพิ่มกิจกรรมใหม่
                </button>
            </div>
            <div id="admin-activities-list" class="space-y-3"></div>
        </section>

        <!-- ADMIN TAB 3: UPLOAD & DRIVE IMPORT -->
        <section id="admin-sec-upload" class="hidden space-y-5">
            <!-- Import from Google Drive Folder -->
            <form onsubmit="handleImportDriveFolder(event)" class="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-3.5">
                <div class="flex items-center gap-2">
                    <div class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <i class="ph-fill ph-google-drive-logo text-lg"></i>
                    </div>
                    <div>
                        <h3 class="text-sm font-extrabold text-gray-900">นำเข้ายกโฟลเดอร์จาก Google Drive (แนะนำ)</h3>
                        <p class="text-[11px] text-gray-500">วางลิงก์โฟลเดอร์หลัก ระบบจะดึงไฟล์ PDF/รูปภาพทั้งหมดพร้อมชื่อโฟลเดอร์ย่อย (เช่น เดือน หรือ ห้องเรียน) ให้อัตโนมัติ</p>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">เลือกกิจกรรม *</label>
                        <select id="import-activity-id" required onchange="updateDefaultDateHint('import')" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]"></select>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ลิงก์โฟลเดอร์ Google Drive *</label>
                        <input type="url" id="import-folder-url" required placeholder="https://drive.google.com/drive/folders/..." class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ประเภทผู้รับ</label>
                        <select id="import-cert-type" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                            <option value="รายบุคคล">รายบุคคล</option>
                            <option value="ห้องเรียน">ห้องเรียน</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">รางวัล / ประเภทเริ่มต้น (ไม่บังคับ)</label>
                        <input type="text" id="import-award" placeholder="เช่น เข้าร่วมกิจกรรม" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">วันที่ออกเกียรติบัตรเฉพาะชุดนี้ (เว้นว่าง = ใช้ของกิจกรรม)</label>
                        <input type="date" id="import-issue-date" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                        <p id="import-default-date-hint" class="hidden text-[11px] text-emerald-700 font-bold mt-1"></p>
                    </div>
                    <div class="flex items-end pb-2">
                        <label class="inline-flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                            <input type="checkbox" id="import-skip-certno" class="w-4 h-4 accent-[#d91b42] rounded">
                            ไม่สร้างเลขที่เกียรติบัตร (เว้นว่างไว้)
                        </label>
                    </div>
                </div>
                <div class="flex justify-end">
                    <button type="submit" id="btn-import-drive" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                        <i class="ph-bold ph-download-simple"></i> เริ่มนำเข้าจาก Google Drive
                    </button>
                </div>
            </form>

            <!-- Direct File Upload -->
            <form onsubmit="handleUploadQueueSubmit(event)" class="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-3.5">
                <div class="flex items-center gap-2">
                    <div class="w-8 h-8 rounded-xl bg-red-50 text-[#d91b42] flex items-center justify-center">
                        <i class="ph-fill ph-cloud-arrow-up text-lg"></i>
                    </div>
                    <div>
                        <h3 class="text-sm font-extrabold text-gray-900">อัปโหลดไฟล์จากเครื่องโดยตรง</h3>
                        <p class="text-[11px] text-gray-500">เลือกไฟล์ PDF หรือรูปภาพได้หลายไฟล์พร้อมกัน</p>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">เลือกกิจกรรม *</label>
                        <select id="upload-activity-id" required onchange="updateDefaultDateHint('upload')" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white"></select>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ประเภทผู้รับ</label>
                        <select id="upload-cert-type" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                            <option value="รายบุคคล">รายบุคคล</option>
                            <option value="ห้องเรียน">ห้องเรียน</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">วันที่ออกเฉพาะชุดนี้ (เว้นว่าง = ใช้ของกิจกรรม)</label>
                        <input type="date" id="upload-issue-date" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                        <p id="upload-default-date-hint" class="hidden text-[11px] text-emerald-700 font-bold mt-1"></p>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">รางวัลเริ่มต้น (ไม่บังคับ)</label>
                        <input type="text" id="upload-default-award" placeholder="เช่น รางวัลชนะเลิศ / เข้าร่วมกิจกรรม" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">หมวดหมู่ / เดือน (ไม่บังคับ)</label>
                        <input type="text" id="upload-default-grade" placeholder="เช่น ธันวาคม 2569 หรือ ม.5" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                    </div>
                </div>
                <div class="border-2 border-dashed border-gray-200 hover:border-[#d91b42] rounded-2xl p-5 text-center transition-colors">
                    <input type="file" id="upload-files-input" multiple accept=".pdf,image/*" onchange="handleUploadFilesSelect(event)" class="hidden">
                    <label for="upload-files-input" class="cursor-pointer inline-flex flex-col items-center gap-1.5">
                        <i class="ph-duotone ph-file-arrow-up text-3xl text-[#d91b42]"></i>
                        <span class="text-xs font-bold text-gray-800">คลิกเพื่อเลือกไฟล์เกียรติบัตร (PDF, JPG, PNG)</span>
                        <span class="text-[11px] text-gray-400">ระบบจะอ่านชื่อ-นามสกุลและเลขที่จากชื่อไฟล์ให้อัตโนมัติ</span>
                    </label>
                </div>
                <div id="upload-queue-list" class="space-y-2"></div>
                <div id="upload-submit-wrap" class="hidden flex items-center justify-between pt-2">
                    <span id="upload-queue-count" class="text-xs font-bold text-gray-500"></span>
                    <button type="submit" id="btn-upload-submit" class="px-5 py-2.5 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                        <i class="ph-bold ph-upload-simple"></i> อัปโหลดทั้งหมด
                    </button>
                </div>
            </form>
        </section>

        <!-- ADMIN TAB 4: CERTIFICATES MANAGEMENT -->
        <section id="admin-sec-certs" class="hidden space-y-4">
            <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm space-y-3">
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div class="sm:col-span-4">
                        <select id="admin-certs-act-filter" onchange="onAdminCertsActFilterChange()" class="w-full bg-gray-50 border border-gray-200 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-bold text-gray-700 focus:outline-none focus:border-[#d91b42]"></select>
                    </div>
                    <div class="sm:col-span-3">
                        <select id="admin-certs-sub-filter" onchange="renderAdminCerts()" class="w-full bg-gray-50 border border-gray-200 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-bold text-gray-700 focus:outline-none focus:border-[#d91b42]">
                            <option value="">ทุกหมวดหมู่ / เดือน</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3 relative">
                        <i class="ph ph-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
                        <input type="text" id="admin-certs-search" oninput="renderAdminCerts()" placeholder="ค้นหาชื่อ, เลขที่ KM, รางวัล..." class="w-full bg-gray-50 border border-gray-200 rounded-xl py-2.5 pl-9 pr-3 text-xs sm:text-sm focus:outline-none focus:border-[#d91b42] focus:bg-white">
                    </div>
                    <div class="sm:col-span-2 flex items-center justify-end">
                        <button type="button" onclick="openAiKeyModalFromAdmin()" id="btn-ai-key-status" class="w-full py-2.5 px-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors">
                            <i class="ph-fill ph-sparkle"></i> ตั้งค่า AI
                        </button>
                    </div>
                </div>

                <!-- Bulk Action Bar -->
                <div id="bulk-action-bar" class="hidden bg-red-50/70 border border-red-200 rounded-2xl p-3.5 space-y-3 animate-fade-in">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-extrabold text-[#d91b42]">เลือกอยู่ <span id="bulk-selected-count">0</span> รายการ</span>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" onclick="startAiBulkExtractFromAdmin()" id="btn-ai-bulk-extract" class="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm">
                                <i class="ph-fill ph-sparkle"></i> AI อ่านชื่อจากรูป
                            </button>
                            <button type="button" onclick="handleBulkDeleteCerts()" class="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold flex items-center gap-1">
                                <i class="ph-bold ph-trash"></i> ลบที่เลือก
                            </button>
                            <button type="button" onclick="clearSelectedCerts()" class="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-600 text-[11px] font-bold">ยกเลิก</button>
                        </div>
                    </div>

                    <div id="ai-progress-box" class="hidden bg-white rounded-xl border border-purple-200 p-3 space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <span id="ai-progress-text" class="text-xs font-bold text-purple-800">กำลังให้ AI อ่านชื่อ...</span>
                            <button type="button" onclick="abortAiBulkExtract()" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-[11px] font-bold">หยุด</button>
                        </div>
                        <div class="w-full h-2 bg-purple-100 rounded-full overflow-hidden">
                            <div id="ai-progress-bar" class="h-full bg-purple-600 transition-all duration-300" style="width:0%"></div>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-red-200/60">
                        <input type="text" id="bulk-award" placeholder="เปลี่ยนรางวัล..." class="bg-white border border-gray-200 rounded-xl py-1.5 px-2.5 text-xs">
                        <input type="text" id="bulk-grade" placeholder="หมวดหมู่ / เดือน..." class="bg-white border border-gray-200 rounded-xl py-1.5 px-2.5 text-xs">
                        <input type="date" id="bulk-date" class="bg-white border border-gray-200 rounded-xl py-1.5 px-2 text-xs" title="ตั้งวันที่ออกเกียรติบัตรใหม่">
                        <select id="bulk-type" class="bg-white border border-gray-200 rounded-xl py-1.5 px-2 text-xs">
                            <option value="">ประเภท (ไม่เปลี่ยน)</option>
                            <option value="รายบุคคล">รายบุคคล</option>
                            <option value="ห้องเรียน">ห้องเรียน</option>
                        </select>
                        <select id="bulk-status" class="bg-white border border-gray-200 rounded-xl py-1.5 px-2 text-xs">
                            <option value="">สถานะ (ไม่เปลี่ยน)</option>
                            <option value="published">เผยแพร่</option>
                            <option value="draft">ซ่อน (ฉบับร่าง)</option>
                            <option value="suspended">ระงับชั่วคราว</option>
                            <option value="revoked">ยกเลิก</option>
                        </select>
                        <button type="button" onclick="handleBulkUpdateCerts()" id="btn-bulk-save" class="py-1.5 px-3 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold">บันทึกที่เลือก</button>
                    </div>

                    <div class="flex flex-wrap items-center gap-3 text-[11px] text-gray-700">
                        <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                            <input type="checkbox" id="bulk-clear-date" class="accent-[#d91b42]"> ล้างวันที่รายใบ (ให้ใช้วันที่ของกิจกรรมแทน)
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                            <input type="checkbox" id="bulk-clear-certno" class="accent-[#d91b42]"> ล้างเลขที่ KM
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold text-purple-800">
                            <input type="checkbox" id="ai-include-certno" checked class="accent-purple-600"> ให้ AI อ่านเลขที่ด้วย
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold text-purple-800">
                            <input type="checkbox" id="ai-confirm-uncertain" checked class="accent-purple-600"> ถามแอดมินก่อนเมื่อ AI ไม่มั่นใจ
                        </label>
                    </div>
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 px-1">
                <div class="flex flex-wrap items-center gap-2.5">
                    <label class="inline-flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                        <input type="checkbox" id="admin-select-all-certs" onchange="toggleSelectAllCerts(this.checked)" class="w-4 h-4 accent-[#d91b42] rounded">
                        เลือกทั้งหมดในหน้านี้
                    </label>
                    <button type="button" id="btn-select-all-filtered" onclick="selectAllFilteredCerts()" class="hidden px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-[#d91b42] text-[11px] font-bold transition-colors"></button>
                </div>
                <span id="admin-certs-summary" class="text-xs font-bold text-gray-500"></span>
            </div>

            <div id="admin-certs-list" class="space-y-2.5"></div>
        </section>
    </main>

    <!-- Admin Modal: Add/Edit Activity -->
    <div id="modal-activity" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[115] hidden flex items-center justify-center p-3 sm:p-4">
        <div class="bg-white rounded-3xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div class="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
                <h3 id="modal-act-title" class="text-base font-extrabold text-gray-900">เพิ่มกิจกรรมใหม่</h3>
                <button type="button" onclick="document.getElementById('modal-activity').classList.add('hidden')" class="text-gray-400 hover:text-gray-600 bg-gray-100 rounded-full p-1.5">
                    <i class="ph-bold ph-x"></i>
                </button>
            </div>
            <form onsubmit="handleSaveActivity(event)" class="p-5 overflow-y-auto space-y-3.5 text-sm">
                <input type="hidden" id="act-id">
                <div>
                    <label class="block text-xs font-bold text-gray-600 mb-1">ชื่อกิจกรรม *</label>
                    <input type="text" id="act-name" required class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ปีการศึกษา *</label>
                        <input type="text" id="act-year" required value="2569" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">สถานะ</label>
                        <select id="act-status" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                            <option value="published">เผยแพร่</option>
                            <option value="draft">ซ่อน (ฉบับร่าง)</option>
                        </select>
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ผู้ดูแล / หน่วยงาน</label>
                        <input type="text" id="act-organizer" list="organizer-datalist" placeholder="เช่น สภานักเรียน" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                        <datalist id="organizer-datalist"></datalist>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">รูปแบบการแสดงผล</label>
                        <select id="act-display-mode" class="w-full border border-gray-200 rounded-xl py-2.5 px-3 text-sm bg-gray-50 focus:bg-white">
                            <option value="list">รายชื่อ + แกลเลอรี</option>
                            <option value="gallery">แกลเลอรีอย่างเดียว (ไฟล์ไม่มีชื่อคน)</option>
                        </select>
                    </div>
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 mb-1">วันที่ออกเกียรติบัตรเริ่มต้น (ตั้งค่าครั้งเดียวใช้ได้ทั้งกิจกรรม)</label>
                    <div class="flex items-center gap-2">
                        <input type="text" id="act-default-date" placeholder="เช่น 2 ธันวาคม 2569" class="flex-1 border border-gray-200 rounded-xl py-2 px-3 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:border-[#d91b42]">
                        <input type="date" id="act-default-date-picker" onchange="onActDefaultDatePick(this.value)" class="w-36 border border-gray-200 rounded-xl py-2 px-2 text-xs bg-gray-50 focus:bg-white" title="จิ้มเลือกวันที่จากปฏิทิน">
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1">เกียรติบัตรทุกใบในกิจกรรมนี้ที่ไม่ได้ตั้งวันที่แยกรายใบ จะแสดงวันที่นี้โดยอัตโนมัติ</p>
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 mb-1">รายละเอียดสั้นๆ (ไม่บังคับ)</label>
                    <textarea id="act-desc" rows="2" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-gray-50 focus:bg-white"></textarea>
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 mb-1">ภาพปกกิจกรรม (อัปโหลดหรือวาง URL)</label>
                    <div class="flex items-center gap-2">
                        <input type="url" id="act-cover-url" placeholder="https://..." class="flex-1 border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                        <label class="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer shrink-0">
                            เลือกรูป
                            <input type="file" id="act-cover-file" accept="image/*" onchange="onActCoverFileSelect(event)" class="hidden">
                        </label>
                    </div>
                    <p id="act-cover-status" class="text-[11px] text-emerald-600 font-bold mt-1 hidden"></p>
                </div>
                <div class="border-t border-gray-100 pt-3">
                    <div class="flex items-center justify-between mb-2">
                        <label class="text-xs font-bold text-gray-600">ลิงก์ภายนอก / โฟลเดอร์ย่อย (ไม่บังคับ)</label>
                        <button type="button" onclick="addExternalLinkRow()" class="text-[11px] font-bold text-[#d91b42] hover:underline">+ เพิ่มลิงก์</button>
                    </div>
                    <div id="act-ext-links-container" class="space-y-2"></div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="document.getElementById('modal-activity').classList.add('hidden')" class="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold">ยกเลิก</button>
                    <button type="submit" id="btn-save-activity" class="px-5 py-2 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold">บันทึกกิจกรรม</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Admin Modal: Edit Single Certificate -->
    <div id="modal-edit-cert" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[115] hidden flex items-center justify-center p-3 sm:p-4">
        <div class="bg-white rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div class="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
                <h3 class="text-base font-extrabold text-gray-900">แก้ไขข้อมูลเกียรติบัตร</h3>
                <button type="button" onclick="document.getElementById('modal-edit-cert').classList.add('hidden')" class="text-gray-400 hover:text-gray-600 bg-gray-100 rounded-full p-1.5">
                    <i class="ph-bold ph-x"></i>
                </button>
            </div>
            <form onsubmit="handleUpdateCert(event)" class="p-5 overflow-y-auto space-y-3 text-sm">
                <input type="hidden" id="edit-cert-id">
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">เลขที่ (ไม่ต้องพิมพ์ KM)</label>
                        <input type="text" id="edit-cert-no" placeholder="เช่น 0001/2569" class="cert-code w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">สถานะ</label>
                        <select id="edit-cert-status" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                            <option value="published">เผยแพร่</option>
                            <option value="draft">ซ่อน (ฉบับร่าง)</option>
                            <option value="suspended">ระงับชั่วคราว</option>
                            <option value="revoked">ยกเลิก</option>
                        </select>
                    </div>
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-600 mb-1">ชื่อ-นามสกุล / ห้องเรียนผู้ได้รับ *</label>
                    <input type="text" id="edit-cert-name" required class="w-full border border-gray-200 rounded-xl py-2 px-3 text-sm bg-gray-50 focus:bg-white">
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ประเภทผู้รับ</label>
                        <select id="edit-cert-type" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                            <option value="รายบุคคล">รายบุคคล</option>
                            <option value="ห้องเรียน">ห้องเรียน</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">เลขประจำตัว</label>
                        <input type="text" id="edit-cert-sid" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ระดับชั้น / หมวดหมู่ / เดือน</label>
                        <input type="text" id="edit-cert-grade" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">ห้อง</label>
                        <input type="text" id="edit-cert-room" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">รางวัล / ประเภท</label>
                        <input type="text" id="edit-cert-award" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-600 mb-1">วันที่ออก (เว้นว่าง = ใช้ของกิจกรรม)</label>
                        <input type="text" id="edit-cert-date" placeholder="เช่น 2 ธันวาคม 2569" class="w-full border border-gray-200 rounded-xl py-2 px-3 text-xs bg-gray-50 focus:bg-white">
                    </div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="document.getElementById('modal-edit-cert').classList.add('hidden')" class="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold">ยกเลิก</button>
                    <button type="submit" id="btn-update-cert" class="px-5 py-2 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-xs font-bold">บันทึกการแก้ไข</button>
                </div>
            </form>
        </div>
    </div>`;

    _adminUiMounted = true;
};

// ================= ADMIN TABS & DATA LOADING =================

function switchAdminTab(tab) {
    ['dashboard', 'activities', 'upload', 'certs'].forEach(t => {
        const sec = document.getElementById(`admin-sec-${t}`);
        const btn = document.getElementById(`admintab-${t}`);
        if (!sec || !btn) return;
        if (t === tab) {
            sec.classList.remove('hidden');
            btn.classList.remove('admin-tab-inactive');
            btn.classList.add('admin-tab-active');
        } else {
            sec.classList.add('hidden');
            btn.classList.remove('admin-tab-active');
            btn.classList.add('admin-tab-inactive');
        }
    });

    if (tab === 'activities') renderAdminActivities();
    else if (tab === 'certs') {
        populateAdminSubfolderFilter();
        renderAdminCerts();
    }
}

async function loadAdminData() {
    if (!adminToken) return;
    try {
        const res = await apiPost({ action: 'getAdminData', token: adminToken });
        if (!res || !res.success) {
            throw new Error((res && res.error) || 'โหลดข้อมูลหลังบ้านไม่สำเร็จ');
        }

        adminActivities = sortActivitiesList(res.activities || []);
        adminCertificates = res.certificates || [];
        hasGeminiKey = Boolean(res.hasGeminiKey);
        if (res.contactSettings) contactSettings = res.contactSettings;
        if (res.googleSettings) googleSettings = res.googleSettings;

        renderAdminStats(res.stats);
        loadContactSettingsForm();
        loadGoogleSettingsForm();
        populateOrganizerDatalist();
        populateAdminActivitySelects();
        populateAdminSubfolderFilter();
        renderAdminActivities();
        renderAdminCerts();
        updateDefaultDateHint('import');
        updateDefaultDateHint('upload');
        if (typeof updateAiKeyStatusUI === 'function') updateAiKeyStatusUI();
    } catch (err) {
        showToast(err.message || 'ไม่สามารถโหลดข้อมูลหลังบ้านได้', 'error');
    }
}

function renderAdminStats(stats) {
    const pubCerts = adminCertificates.filter(c => String(c.status) === 'published').length;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('stat-total-acts', adminActivities.length.toLocaleString('th-TH'));
    setTxt('stat-total-certs', adminCertificates.length.toLocaleString('th-TH'));
    setTxt('stat-pub-certs', pubCerts.toLocaleString('th-TH'));
    renderVisitStats(stats);
}

function populateOrganizerDatalist() {
    const dl = document.getElementById('organizer-datalist');
    if (!dl) return;
    const merged = Array.from(new Set([
        ...DEFAULT_ORGANIZERS,
        ...adminActivities.map(a => String(a.organizer || '').trim()).filter(Boolean)
    ]));
    dl.innerHTML = merged.map(o => `<option value="${escapeHtml(o)}"></option>`).join('');
}

function populateAdminActivitySelects() {
    const opts = adminActivities.map(a => `<option value="${escapeHtml(a.id)}">[ปี ${escapeHtml(a.year)}] ${escapeHtml(a.name)}</option>`).join('');
    ['import-activity-id', 'upload-activity-id'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const prev = el.value;
        el.innerHTML = `<option value="">-- เลือกกิจกรรม --</option>` + opts;
        if (prev) el.value = prev;
    });

    const filterSel = document.getElementById('admin-certs-act-filter');
    if (filterSel) {
        const prev = filterSel.value;
        filterSel.innerHTML = `<option value="">ทุกกิจกรรม (${adminCertificates.length} ใบ)</option>` + opts;
        if (prev) filterSel.value = prev;
    }
}

function populateAdminSubfolderFilter() {
    const subSel = document.getElementById('admin-certs-sub-filter');
    const actSel = document.getElementById('admin-certs-act-filter');
    if (!subSel) return;

    const actId = actSel ? actSel.value : '';
    const prev = subSel.value;
    const counts = {};
    adminCertificates.forEach(c => {
        if (actId && String(c.activityId) !== String(actId)) return;
        const gr = formatGradeRoom(c);
        if (gr) counts[gr] = (counts[gr] || 0) + 1;
    });

    const keys = Object.keys(counts).sort((a, b) => {
        const ma = parseThaiMonthOrder(a);
        const mb = parseThaiMonthOrder(b);
        if (ma !== null && mb !== null) return mb - ma;
        return a.localeCompare(b, 'th', { numeric: true });
    });

    subSel.innerHTML = `<option value="">ทุกหมวดหมู่ / เดือน</option>` +
        keys.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)} (${counts[k]})</option>`).join('');
    if (keys.includes(prev)) subSel.value = prev;
}

function onAdminCertsActFilterChange() {
    populateAdminSubfolderFilter();
    renderAdminCerts();
}

function updateDefaultDateHint(prefix) {
    const actSel = document.getElementById(`${prefix}-activity-id`);
    const hintEl = document.getElementById(`${prefix}-default-date-hint`);
    if (!actSel || !hintEl) return;
    const act = adminActivities.find(a => String(a.id) === String(actSel.value));
    const defDate = act ? formatThaiDateDisplay(act.defaultIssueDate) : '';
    if (defDate) {
        hintEl.textContent = `วันออกเกียรติบัตรของกิจกรรมนี้: ${defDate} (เว้นว่างไว้เพื่อใช้ค่านี้ได้เลย)`;
        hintEl.classList.remove('hidden');
    } else {
        hintEl.textContent = '';
        hintEl.classList.add('hidden');
    }
}

function onActDefaultDatePick(isoVal) {
    if (!isoVal) return;
    const inp = document.getElementById('act-default-date');
    if (inp) inp.value = formatThaiDateFromInput(isoVal);
}

// ================= CONTACT & GOOGLE SETTINGS =================

function loadContactSettingsForm() {
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('setting-contact-line', contactSettings.line);
    setVal('setting-contact-fb', contactSettings.fb);
    setVal('setting-contact-note', contactSettings.note);
}

async function handleSaveContactSettings(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-save-contact');
    btn.disabled = true;
    try {
        const res = await apiPost({
            action: 'saveContactSettings',
            token: adminToken,
            data: {
                line: document.getElementById('setting-contact-line').value.trim(),
                fb: document.getElementById('setting-contact-fb').value.trim(),
                note: document.getElementById('setting-contact-note').value.trim()
            }
        });
        if (!res || !res.success) throw new Error((res && res.error) || 'บันทึกไม่สำเร็จ');
        contactSettings = res.contactSettings || contactSettings;
        showToast(res.message || 'บันทึกเรียบร้อยแล้ว', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

function loadGoogleSettingsForm() {
    const clientEl = document.getElementById('setting-google-client-id');
    if (clientEl) clientEl.value = googleSettings.clientId || '';

    adminEmailItems = String(googleSettings.adminEmails || '')
        .split(/[\n,;]+/)
        .map(s => s.trim().toLowerCase())
        .filter(Boolean);
    adminEmailItems = Array.from(new Set(adminEmailItems));
    renderAdminEmailList();
}

function renderAdminEmailList() {
    const listEl = document.getElementById('admin-emails-list');
    const countEl = document.getElementById('admin-emails-count');
    if (!listEl) return;

    if (countEl) countEl.textContent = `${adminEmailItems.length} อีเมล`;

    if (adminEmailItems.length === 0) {
        listEl.innerHTML = `<div class="bg-gray-50 border border-dashed border-gray-200 rounded-xl py-3 px-3 text-center text-[11px] text-gray-400">ยังไม่มีอีเมลแอดมิน พิมพ์อีเมลด้านบนแล้วกด "+ เพิ่มอีเมล"</div>`;
        return;
    }

    const myEmail = String((currentUser && currentUser.email) || '').trim().toLowerCase();
    listEl.innerHTML = adminEmailItems.map((email, idx) => {
        const isMe = myEmail && email === myEmail;
        return `
            <div class="flex items-center justify-between gap-2 bg-gray-50 border border-gray-200/80 rounded-xl px-3 py-2">
                <div class="flex items-center gap-2 min-w-0">
                    <i class="ph-fill ph-shield-check text-[#d91b42] text-sm shrink-0"></i>
                    <span class="text-xs font-semibold text-gray-800 truncate">${escapeHtml(email)}</span>
                    ${isMe ? `<span class="px-1.5 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold shrink-0">คุณ</span>` : ''}
                </div>
                <button type="button" onclick="removeAdminEmailItem(${idx})" title="ลบอีเมลนี้" class="w-6 h-6 rounded-lg bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 text-gray-400 hover:text-red-600 flex items-center justify-center shrink-0 transition-colors">
                    <i class="ph-bold ph-x text-xs"></i>
                </button>
            </div>`;
    }).join('');
}

function onNewAdminEmailKeydown(e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        addAdminEmailItem();
    }
}

function addAdminEmailItem() {
    const inp = document.getElementById('new-admin-email-input');
    if (!inp) return;
    const raw = String(inp.value || '').trim().toLowerCase();
    if (!raw) return;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
        showToast('รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', 'error');
        return;
    }
    if (adminEmailItems.includes(raw)) {
        showToast('อีเมลนี้อยู่ในรายชื่ออยู่แล้ว', 'info');
        inp.value = '';
        return;
    }

    adminEmailItems.push(raw);
    inp.value = '';
    renderAdminEmailList();
}

function removeAdminEmailItem(idx) {
    if (idx < 0 || idx >= adminEmailItems.length) return;
    adminEmailItems.splice(idx, 1);
    renderAdminEmailList();
}

async function handleSaveGoogleSettings(e) {
    e.preventDefault();
    const pendingInp = document.getElementById('new-admin-email-input');
    if (pendingInp && pendingInp.value.trim()) {
        const pendingEmail = pendingInp.value.trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pendingEmail) && !adminEmailItems.includes(pendingEmail)) {
            adminEmailItems.push(pendingEmail);
            pendingInp.value = '';
            renderAdminEmailList();
        }
    }

    const btn = document.getElementById('btn-save-google');
    btn.disabled = true;
    try {
        const res = await apiPost({
            action: 'saveGoogleSettings',
            token: adminToken,
            data: {
                clientId: document.getElementById('setting-google-client-id').value.trim(),
                adminEmails: adminEmailItems.join(', ')
            }
        });
        if (!res || !res.success) throw new Error((res && res.error) || 'บันทึกไม่สำเร็จ');
        googleSettings = res.googleSettings || googleSettings;
        googleClientId = googleSettings.clientId || '';
        loadGoogleSettingsForm();
        showToast(res.message || 'บันทึกการตั้งค่า Google เรียบร้อยแล้ว', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

// ================= ACTIVITIES CRUD & ORDERING =================

function renderAdminActivities() {
    const list = document.getElementById('admin-activities-list');
    if (!list) return;

    const countMap = {};
    adminCertificates.forEach(c => {
        countMap[c.activityId] = (countMap[c.activityId] || 0) + 1;
    });

    if (adminActivities.length === 0) {
        list.innerHTML = `<div class="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-400">ยังไม่มีกิจกรรมในระบบ กด "เพิ่มกิจกรรมใหม่" เพื่อเริ่มต้น</div>`;
        return;
    }

    list.innerHTML = adminActivities.map((a, idx) => {
        const safeId = escapeHtml(a.id).replace(/'/g, "\\'");
        const count = countMap[a.id] || 0;
        const isPub = String(a.status) === 'published';
        const defDate = formatThaiDateDisplay(a.defaultIssueDate);
        return `
            <div class="bg-white rounded-2xl border ${a.isPinned ? 'border-amber-200 bg-amber-50/20' : 'border-gray-100'} p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                        <span class="px-2 py-0.5 rounded-full ${isPub ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'} text-[10px] font-bold">${isPub ? 'เผยแพร่' : 'ซ่อน'}</span>
                        <span class="px-2 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold">ปี ${escapeHtml(a.year)}</span>
                        <span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold">${count} ใบ</span>
                        ${defDate ? `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold inline-flex items-center gap-1"><i class="ph ph-calendar"></i> ${escapeHtml(defDate)}</span>` : ''}
                        ${a.isPinned ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">ปักหมุด</span>` : ''}
                    </div>
                    <p class="text-sm font-extrabold text-gray-900 truncate">${escapeHtml(a.name)}</p>
                    ${a.organizer ? `<p class="text-[11px] text-gray-500">${escapeHtml(a.organizer)}</p>` : ''}
                </div>
                <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <button type="button" onclick="togglePinActivity('${safeId}')" title="ปักหมุด" class="w-8 h-8 rounded-xl ${a.isPinned ? 'bg-amber-400 text-amber-950' : 'bg-gray-100 hover:bg-amber-100 text-gray-600'} flex items-center justify-center transition-colors">
                        <i class="ph-fill ph-push-pin text-sm"></i>
                    </button>
                    <button type="button" onclick="moveActivityOrder(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 disabled:opacity-35 text-gray-700 flex items-center justify-center">
                        <i class="ph-bold ph-arrow-up text-xs"></i>
                    </button>
                    <button type="button" onclick="moveActivityOrder(${idx}, 1)" ${idx === adminActivities.length - 1 ? 'disabled' : ''} class="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 disabled:opacity-35 text-gray-700 flex items-center justify-center">
                        <i class="ph-bold ph-arrow-down text-xs"></i>
                    </button>
                    <button type="button" onclick="openActivityModal('${safeId}')" class="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold">แก้ไข</button>
                    <button type="button" onclick="handleDeleteActivity('${safeId}')" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-[#d91b42] text-xs font-bold">ลบ</button>
                </div>
            </div>`;
    }).join('');
}

function togglePinActivity(actId) {
    const act = adminActivities.find(a => String(a.id) === String(actId));
    if (!act) return;
    act.isPinned = !act.isPinned;
    adminActivities = sortActivitiesList(adminActivities);
    renderAdminActivities();
    scheduleSaveActivitiesOrder();
}

function moveActivityOrder(index, delta) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= adminActivities.length) return;
    const temp = adminActivities[index];
    adminActivities[index] = adminActivities[nextIdx];
    adminActivities[nextIdx] = temp;
    adminActivities.forEach((a, i) => { a.sortOrder = i + 1; });
    renderAdminActivities();
    scheduleSaveActivitiesOrder();
}

function scheduleSaveActivitiesOrder() {
    clearTimeout(saveActOrderTimer);
    saveActOrderTimer = setTimeout(async () => {
        try {
            const items = adminActivities.map((a, i) => ({
                id: a.id,
                isPinned: Boolean(a.isPinned),
                sortOrder: i + 1
            }));
            const res = await apiPost({ action: 'updateActivitiesOrder', token: adminToken, data: { items } });
            if (res && res.success) showToast('บันทึกลำดับกิจกรรมแล้ว', 'success');
        } catch (err) {
            showToast(err.message || 'บันทึกลำดับไม่สำเร็จ', 'error');
        }
    }, 600);
}

function addExternalLinkRow(title = '', url = '') {
    const container = document.getElementById('act-ext-links-container');
    if (!container) return;
    const row = document.createElement('div');
    row.className = 'flex items-center gap-1.5 ext-link-row';
    row.innerHTML = `
        <input type="text" placeholder="ชื่อส่วน/โฟลเดอร์" value="${escapeHtml(title)}" class="ext-title w-1/3 border border-gray-200 rounded-xl py-1.5 px-2.5 text-xs bg-gray-50 focus:bg-white">
        <input type="url" placeholder="https://..." value="${escapeHtml(url)}" class="ext-url flex-1 border border-gray-200 rounded-xl py-1.5 px-2.5 text-xs bg-gray-50 focus:bg-white">
        <button type="button" onclick="this.parentElement.remove()" class="p-1.5 text-gray-400 hover:text-red-600"><i class="ph-bold ph-x"></i></button>`;
    container.appendChild(row);
}

function openActivityModal(actId = '') {
    pendingActCoverData = null;
    const act = actId ? adminActivities.find(a => String(a.id) === String(actId)) : null;

    document.getElementById('modal-act-title').textContent = act ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรมใหม่';
    document.getElementById('act-id').value = act ? act.id : '';
    document.getElementById('act-name').value = act ? (act.name || '') : '';
    document.getElementById('act-year').value = act ? (act.year || '2569') : String(new Date().getFullYear() + 543);
    document.getElementById('act-status').value = act ? (act.status || 'published') : 'published';
    document.getElementById('act-organizer').value = act ? (act.organizer || '') : '';
    document.getElementById('act-display-mode').value = act ? (act.displayMode || 'list') : 'list';
    document.getElementById('act-default-date').value = act ? (formatThaiDateDisplay(act.defaultIssueDate) || '') : '';
    const datePicker = document.getElementById('act-default-date-picker');
    if (datePicker) datePicker.value = '';
    document.getElementById('act-desc').value = act ? (act.desc || '') : '';
    document.getElementById('act-cover-url').value = act ? (act.coverUrl || '') : '';

    const coverStatus = document.getElementById('act-cover-status');
    if (coverStatus) {
        coverStatus.textContent = '';
        coverStatus.classList.add('hidden');
    }

    const extBox = document.getElementById('act-ext-links-container');
    extBox.innerHTML = '';
    const links = act ? parseExternalLinks(act.externalUrl) : [];
    links.forEach(l => addExternalLinkRow(l.title, l.url));

    document.getElementById('modal-activity').classList.remove('hidden');
}

async function onActCoverFileSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
        const base64 = await fileToBase64(file);
        pendingActCoverData = { base64, fileName: file.name, mimeType: file.type || 'image/jpeg' };
        const st = document.getElementById('act-cover-status');
        if (st) {
            st.textContent = `เลือกไฟล์แล้ว: ${file.name}`;
            st.classList.remove('hidden');
        }
    } catch (err) {
        showToast('อ่านไฟล์ภาพปกไม่สำเร็จ', 'error');
    } finally {
        e.target.value = '';
    }
}

async function handleSaveActivity(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-save-activity');
    btn.disabled = true;

    const extRows = Array.from(document.querySelectorAll('#act-ext-links-container .ext-link-row'));
    const extLinks = extRows.map(r => ({
        title: r.querySelector('.ext-title').value.trim(),
        url: r.querySelector('.ext-url').value.trim()
    })).filter(l => l.url);

    let externalUrl = '';
    if (extLinks.length === 1 && !extLinks[0].title) externalUrl = extLinks[0].url;
    else if (extLinks.length > 0) externalUrl = JSON.stringify(extLinks);

    const payload = {
        id: document.getElementById('act-id').value.trim(),
        name: document.getElementById('act-name').value.trim(),
        year: document.getElementById('act-year').value.trim(),
        status: document.getElementById('act-status').value,
        organizer: document.getElementById('act-organizer').value.trim(),
        displayMode: document.getElementById('act-display-mode').value,
        defaultIssueDate: document.getElementById('act-default-date').value.trim(),
        desc: document.getElementById('act-desc').value.trim(),
        coverUrl: document.getElementById('act-cover-url').value.trim(),
        externalUrl
    };

    if (pendingActCoverData) {
        payload.coverBase64 = pendingActCoverData.base64;
        payload.coverFileName = pendingActCoverData.fileName;
        payload.coverMimeType = pendingActCoverData.mimeType;
    }

    try {
        const res = await apiPost({ action: 'saveActivity', token: adminToken, data: payload });
        if (!res || !res.success) throw new Error((res && res.error) || 'บันทึกกิจกรรมไม่สำเร็จ');
        document.getElementById('modal-activity').classList.add('hidden');
        showToast(res.message || 'บันทึกกิจกรรมแล้ว', 'success');
        loadAdminData();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

async function handleDeleteActivity(actId) {
    const act = adminActivities.find(a => String(a.id) === String(actId));
    const ok = await showConfirm('ลบกิจกรรม', `ต้องการลบกิจกรรม "${(act && act.name) || actId}" ใช่หรือไม่?`);
    if (!ok) return;

    try {
        const res = await apiPost({ action: 'deleteActivity', token: adminToken, id: actId });
        if (!res || !res.success) throw new Error((res && res.error) || 'ลบกิจกรรมไม่สำเร็จ');
        showToast(res.message || 'ลบกิจกรรมแล้ว', 'success');
        loadAdminData();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ================= UPLOAD & DRIVE IMPORT =================

async function handleImportDriveFolder(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-import-drive');
    btn.disabled = true;
    btn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i> กำลังนำเข้าจาก Drive...`;

    try {
        const issueRaw = document.getElementById('import-issue-date').value;
        const res = await apiPost({
            action: 'importDriveFolder',
            token: adminToken,
            data: {
                activityId: document.getElementById('import-activity-id').value,
                folderUrl: document.getElementById('import-folder-url').value.trim(),
                certType: document.getElementById('import-cert-type').value,
                award: document.getElementById('import-award').value.trim(),
                issueDate: issueRaw ? formatThaiDateFromInput(issueRaw) : '',
                skipCertNo: document.getElementById('import-skip-certno').checked
            }
        });
        if (!res || !res.success) throw new Error((res && res.error) || 'นำเข้าไม่สำเร็จ');
        showToast(res.message || 'นำเข้าสำเร็จ', 'success');
        document.getElementById('import-folder-url').value = '';
        loadAdminData();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="ph-bold ph-download-simple"></i> เริ่มนำเข้าจาก Google Drive`;
    }
}

function handleUploadFilesSelect(e) {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
        const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
        uploadQueue.push({
            id: 'Q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            file,
            recipientName: baseName,
            certNo: ''
        });
    });
    e.target.value = '';
    renderUploadQueue();
}

function renderUploadQueue() {
    const list = document.getElementById('upload-queue-list');
    const wrap = document.getElementById('upload-submit-wrap');
    const countEl = document.getElementById('upload-queue-count');
    if (!list || !wrap) return;

    if (uploadQueue.length === 0) {
        list.innerHTML = '';
        wrap.classList.add('hidden');
        return;
    }

    wrap.classList.remove('hidden');
    if (countEl) countEl.textContent = `พร้อมอัปโหลด ${uploadQueue.length} ไฟล์`;

    list.innerHTML = uploadQueue.map((item, idx) => `
        <div class="bg-gray-50 border border-gray-200 rounded-xl p-2.5 flex flex-wrap items-center gap-2">
            <span class="text-[11px] font-bold text-gray-400 w-5">${idx + 1}.</span>
            <input type="text" value="${escapeHtml(item.recipientName)}" onchange="uploadQueue[${idx}].recipientName = this.value" placeholder="ชื่อผู้รับ" class="flex-1 min-w-[140px] bg-white border border-gray-200 rounded-lg py-1.5 px-2.5 text-xs">
            <input type="text" value="${escapeHtml(item.certNo)}" onchange="uploadQueue[${idx}].certNo = this.value" placeholder="เลขที่ (เว้นว่าง=รันอัตโนมัติ)" class="cert-code w-40 bg-white border border-gray-200 rounded-lg py-1.5 px-2.5 text-xs">
            <button type="button" onclick="removeQueueItem(${idx})" class="p-1.5 text-gray-400 hover:text-red-600"><i class="ph-bold ph-x"></i></button>
        </div>`).join('');
}

function removeQueueItem(idx) {
    uploadQueue.splice(idx, 1);
    renderUploadQueue();
}

async function handleUploadQueueSubmit(e) {
    e.preventDefault();
    const activityId = document.getElementById('upload-activity-id').value;
    if (!activityId || uploadQueue.length === 0) {
        showToast('กรุณาเลือกกิจกรรมและไฟล์ที่ต้องการอัปโหลด', 'error');
        return;
    }

    const btn = document.getElementById('btn-upload-submit');
    btn.disabled = true;

    const certType = document.getElementById('upload-cert-type').value;
    const issueRaw = document.getElementById('upload-issue-date').value;
    const issueDate = issueRaw ? formatThaiDateFromInput(issueRaw) : '';
    const award = document.getElementById('upload-default-award').value.trim();
    const grade = document.getElementById('upload-default-grade').value.trim();

    let okCount = 0;
    for (let i = 0; i < uploadQueue.length; i++) {
        const item = uploadQueue[i];
        btn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i> กำลังอัปโหลด (${i + 1}/${uploadQueue.length})...`;
        try {
            const base64 = await fileToBase64(item.file);
            const res = await apiPost({
                action: 'uploadCertificate',
                token: adminToken,
                data: {
                    activityId,
                    certNo: item.certNo.trim(),
                    recipientName: item.recipientName.trim() || item.file.name,
                    certType,
                    award,
                    grade,
                    issueDate,
                    fileBase64: base64,
                    fileName: item.file.name,
                    mimeType: item.file.type || 'application/pdf'
                }
            });
            if (res && res.success) okCount++;
        } catch (err) {
            showToast(`อัปโหลดไฟล์ ${item.file.name} ไม่สำเร็จ: ${err.message}`, 'error');
        }
    }

    uploadQueue = [];
    renderUploadQueue();
    btn.disabled = false;
    btn.innerHTML = `<i class="ph-bold ph-upload-simple"></i> อัปโหลดทั้งหมด`;
    showToast(`อัปโหลดเกียรติบัตรสำเร็จ ${okCount} ไฟล์`, 'success');
    loadAdminData();
}

// ================= CERTIFICATES MANAGEMENT & BULK ACTIONS =================

function renderAdminCerts() {
    const list = document.getElementById('admin-certs-list');
    const summary = document.getElementById('admin-certs-summary');
    const btnSelectFiltered = document.getElementById('btn-select-all-filtered');
    if (!list) return;

    const actFilter = document.getElementById('admin-certs-act-filter').value;
    const subFilter = document.getElementById('admin-certs-sub-filter') ? document.getElementById('admin-certs-sub-filter').value : '';
    const q = String(document.getElementById('admin-certs-search').value || '').trim().toLowerCase();

    const actMap = {};
    adminActivities.forEach(a => { actMap[a.id] = a; });

    const filtered = adminCertificates.filter(c => {
        if (actFilter && String(c.activityId) !== String(actFilter)) return false;
        const gr = formatGradeRoom(c);
        if (subFilter && gr !== subFilter) return false;
        if (!q) return true;
        const a = actMap[c.activityId];
        const hay = `${c.recipientName || ''} ${c.certNo || ''} km ${c.certNo || ''} ${c.award || ''} ${gr} ${(a && a.name) || ''}`.toLowerCase();
        return hay.includes(q);
    });

    lastRenderedAdminCerts = filtered;
    const shown = filtered.slice(0, 120);
    if (summary) {
        summary.textContent = `แสดง ${shown.length.toLocaleString('th-TH')} จาก ${filtered.length.toLocaleString('th-TH')} รายการ`;
    }

    if (btnSelectFiltered) {
        if (filtered.length > shown.length) {
            btnSelectFiltered.textContent = `เลือกทั้งหมดที่กรองได้ (${filtered.length.toLocaleString('th-TH')} รายการ)`;
            btnSelectFiltered.classList.remove('hidden');
        } else {
            btnSelectFiltered.classList.add('hidden');
        }
    }

    const selAll = document.getElementById('admin-select-all-certs');
    if (selAll) {
        selAll.checked = shown.length > 0 && shown.every(c => selectedCertIds.has(String(c.id)));
    }
    updateBulkBarUI();

    if (shown.length === 0) {
        list.innerHTML = `<div class="bg-white rounded-2xl border border-gray-100 p-8 text-center text-xs text-gray-400">ไม่พบรายการเกียรติบัตร</div>`;
        return;
    }

    list.innerHTML = shown.map(c => {
        const safeId = escapeHtml(c.id).replace(/'/g, "\\'");
        const act = actMap[c.activityId];
        const checked = selectedCertIds.has(String(c.id));
        const gr = formatGradeRoom(c);
        const ownDate = formatThaiDateDisplay(c.issueDate);
        const actDefDate = act ? formatThaiDateDisplay(act.defaultIssueDate) : '';
        const dateBadge = ownDate
            ? `<span class="text-[10px] text-gray-500 inline-flex items-center gap-0.5"><i class="ph ph-calendar"></i> ${escapeHtml(ownDate)}</span>`
            : (actDefDate ? `<span class="text-[10px] text-blue-600 inline-flex items-center gap-0.5"><i class="ph ph-calendar"></i> ${escapeHtml(actDefDate)} (ตามกิจกรรม)</span>` : '');

        return `
            <div class="bg-white rounded-2xl border ${checked ? 'border-[#d91b42] bg-red-50/20' : 'border-gray-100'} p-3 shadow-sm flex items-center justify-between gap-3">
                <div class="flex items-start gap-2.5 min-w-0 flex-1">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSelectCert('${safeId}', this.checked)" class="w-4 h-4 mt-1 accent-[#d91b42] rounded shrink-0">
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                            ${c.certNo ? `<span class="cert-code px-2 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold">KM ${escapeHtml(c.certNo)}</span>` : ''}
                            ${gr ? `<span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold">${escapeHtml(gr)}</span>` : ''}
                            ${c.award ? `<span class="text-[10px] font-bold text-amber-700">${escapeHtml(c.award)}</span>` : ''}
                            <span class="px-2 py-0.5 rounded-full ${c.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'} text-[10px] font-bold">${escapeHtml(c.status)}</span>
                            ${dateBadge}
                        </div>
                        <p class="text-xs sm:text-sm font-extrabold text-gray-900 truncate">${escapeHtml(c.recipientName || '-')}</p>
                        <p class="text-[11px] text-gray-400 truncate">${escapeHtml((act && act.name) || '-')}</p>
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="openPreviewModal('${safeId}', true)" class="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center" title="ดูตัวอย่าง">
                        <i class="ph-bold ph-eye text-sm"></i>
                    </button>
                    <button type="button" onclick="openEditCertModal('${safeId}')" class="px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-bold">แก้ไข</button>
                    <button type="button" onclick="handleDeleteCert('${safeId}')" class="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-[#d91b42] text-[11px] font-bold">ลบ</button>
                </div>
            </div>`;
    }).join('');
}

function toggleSelectCert(id, isChecked) {
    if (isChecked) selectedCertIds.add(String(id));
    else selectedCertIds.delete(String(id));
    updateBulkBarUI();
}

function toggleSelectAllCerts(isChecked) {
    const shown = lastRenderedAdminCerts.slice(0, 120);
    shown.forEach(c => {
        if (isChecked) selectedCertIds.add(String(c.id));
        else selectedCertIds.delete(String(c.id));
    });
    renderAdminCerts();
}

function selectAllFilteredCerts() {
    lastRenderedAdminCerts.forEach(c => selectedCertIds.add(String(c.id)));
    renderAdminCerts();
    showToast(`เลือกทั้งหมด ${lastRenderedAdminCerts.length.toLocaleString('th-TH')} รายการแล้ว`, 'info');
}

function clearSelectedCerts() {
    selectedCertIds.clear();
    renderAdminCerts();
}

function updateBulkBarUI() {
    const bar = document.getElementById('bulk-action-bar');
    const countEl = document.getElementById('bulk-selected-count');
    if (!bar) return;
    bar.classList.toggle('hidden', selectedCertIds.size === 0);
    if (countEl) countEl.textContent = selectedCertIds.size.toLocaleString('th-TH');
}

async function handleBulkUpdateCerts() {
    if (selectedCertIds.size === 0) return;
    const award = document.getElementById('bulk-award').value.trim();
    const grade = document.getElementById('bulk-grade').value.trim();
    const dateRaw = document.getElementById('bulk-date').value;
    const certType = document.getElementById('bulk-type').value;
    const status = document.getElementById('bulk-status').value;
    const clearCertNo = document.getElementById('bulk-clear-certno').checked;
    const clearIssueDate = document.getElementById('bulk-clear-date').checked;

    const items = Array.from(selectedCertIds).map(id => {
        const patch = { id };
        if (award) patch.award = award;
        if (grade) patch.grade = grade;
        if (clearIssueDate) patch.clearIssueDate = true;
        else if (dateRaw) patch.issueDate = formatThaiDateFromInput(dateRaw);
        if (certType) patch.certType = certType;
        if (status) patch.status = status;
        if (clearCertNo) patch.clearCertNo = true;
        return patch;
    });

    const btn = document.getElementById('btn-bulk-save');
    btn.disabled = true;
    try {
        const res = await apiPost({ action: 'bulkUpdateCertificates', token: adminToken, data: { items } });
        if (!res || !res.success) throw new Error((res && res.error) || 'อัปเดตไม่สำเร็จ');
        showToast(res.message || 'อัปเดตสำเร็จ', 'success');
        document.getElementById('bulk-award').value = '';
        document.getElementById('bulk-grade').value = '';
        document.getElementById('bulk-date').value = '';
        document.getElementById('bulk-type').value = '';
        document.getElementById('bulk-status').value = '';
        document.getElementById('bulk-clear-certno').checked = false;
        document.getElementById('bulk-clear-date').checked = false;
        selectedCertIds.clear();
        loadAdminData();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

async function handleBulkDeleteCerts() {
    if (selectedCertIds.size === 0) return;
    const ok = await showConfirm('ลบเกียรติบัตรหลายรายการ', `ต้องการลบเกียรติบัตรที่เลือกทั้งหมด ${selectedCertIds.size} รายการใช่หรือไม่?`);
    if (!ok) return;

    const ids = Array.from(selectedCertIds);
    let done = 0;
    for (const id of ids) {
        try {
            const res = await apiPost({ action: 'deleteCertificate', token: adminToken, id });
            if (res && res.success) done++;
        } catch (e) {}
    }
    selectedCertIds.clear();
    showToast(`ลบเกียรติบัตรสำเร็จ ${done} รายการ`, 'success');
    loadAdminData();
}

function openEditCertModal(certId) {
    const cert = adminCertificates.find(c => String(c.id) === String(certId));
    if (!cert) return;
    document.getElementById('edit-cert-id').value = cert.id;
    document.getElementById('edit-cert-no').value = cert.certNo || '';
    document.getElementById('edit-cert-status').value = cert.status || 'published';
    document.getElementById('edit-cert-name').value = cert.recipientName || '';
    document.getElementById('edit-cert-type').value = cert.certType || 'รายบุคคล';
    document.getElementById('edit-cert-sid').value = cert.studentId || '';
    document.getElementById('edit-cert-grade').value = cert.grade || '';
    document.getElementById('edit-cert-room').value = cert.room || '';
    document.getElementById('edit-cert-award').value = cert.award || '';
    document.getElementById('edit-cert-date').value = formatThaiDateDisplay(cert.issueDate) || '';
    document.getElementById('modal-edit-cert').classList.remove('hidden');
}

async function handleUpdateCert(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-update-cert');
    btn.disabled = true;
    try {
        const res = await apiPost({
            action: 'updateCertificate',
            token: adminToken,
            data: {
                id: document.getElementById('edit-cert-id').value,
                certNo: document.getElementById('edit-cert-no').value.trim(),
                status: document.getElementById('edit-cert-status').value,
                recipientName: document.getElementById('edit-cert-name').value.trim(),
                certType: document.getElementById('edit-cert-type').value,
                studentId: document.getElementById('edit-cert-sid').value.trim(),
                grade: document.getElementById('edit-cert-grade').value.trim(),
                room: document.getElementById('edit-cert-room').value.trim(),
                award: document.getElementById('edit-cert-award').value.trim(),
                issueDate: document.getElementById('edit-cert-date').value.trim()
            }
        });
        if (!res || !res.success) throw new Error((res && res.error) || 'บันทึกไม่สำเร็จ');
        document.getElementById('modal-edit-cert').classList.add('hidden');
        showToast(res.message || 'บันทึกการแก้ไขแล้ว', 'success');
        loadAdminData();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

async function handleDeleteCert(certId) {
    const cert = adminCertificates.find(c => String(c.id) === String(certId));
    const ok = await showConfirm('ลบเกียรติบัตร', `ต้องการลบเกียรติบัตรของ "${(cert && cert.recipientName) || certId}" ใช่หรือไม่?`);
    if (!ok) return;

    try {
        const res = await apiPost({ action: 'deleteCertificate', token: adminToken, id: certId });
        if (!res || !res.success) throw new Error((res && res.error) || 'ลบไม่สำเร็จ');
        showToast(res.message || 'ลบเกียรติบัตรแล้ว', 'success');
        loadAdminData();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ================= LAZY LOAD TRIGGERS FOR AI MODULE =================

async function openAiKeyModalFromAdmin() {
    try {
        await ensureAdminAiModuleLoaded();
        if (typeof openAiKeyModal === 'function') openAiKeyModal();
    } catch (err) {
        showToast(err.message || 'ไม่สามารถโหลดโมดูล AI ได้', 'error');
    }
}

async function startAiBulkExtractFromAdmin() {
    try {
        await ensureAdminAiModuleLoaded();
        if (typeof startAiBulkExtract === 'function') startAiBulkExtract();
    } catch (err) {
        showToast(err.message || 'ไม่สามารถโหลดโมดูล AI ได้', 'error');
    }
}
