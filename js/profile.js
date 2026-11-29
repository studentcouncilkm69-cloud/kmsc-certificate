/**
 * =====================================================================
 * js/profile.js - Google Sign-In, โปรไฟล์, เปลี่ยนรูป, บุ๊กมาร์ก และแฟ้มของฉัน
 * =====================================================================
 */

// ================= HEADER USER UI & GOOGLE SIGN-IN =================

function getFallbackAvatarUrl(name) {
    const label = encodeURIComponent(String(name || 'U').trim().slice(0, 2).toUpperCase());
    return `https://placehold.co/96x96/fee2e2/d91b42?text=${label}`;
}

function renderHeaderUserUI() {
    const wrap = document.getElementById('header-user-controls');
    if (!wrap) return;

    const adminView = document.getElementById('admin-view');
    if (adminView && !adminView.classList.contains('hidden')) {
        wrap.classList.add('hidden');
        wrap.classList.remove('flex');
        return;
    }

    if (!googleClientId && !currentUser) {
        wrap.classList.add('hidden');
        wrap.classList.remove('flex');
        return;
    }

    wrap.classList.remove('hidden');
    wrap.classList.add('flex');

    if (currentUser && userToken) {
        const display = currentUser.nickname || currentUser.firstNameTh || currentUser.fullName || currentUser.googleName || 'โปรไฟล์';
        const pic = currentUser.picture || getFallbackAvatarUrl(display);
        wrap.innerHTML = `
            ${isGoogleAdmin && adminToken ? `
                <button type="button" onclick="enterAdminView()" class="px-2.5 sm:px-3 py-1.5 rounded-full bg-red-50 hover:bg-red-100 text-[#d91b42] text-xs font-bold flex items-center gap-1 transition-colors">
                    <i class="ph-bold ph-gear-six"></i> <span class="hidden sm:inline">แอดมิน</span>
                </button>` : ''}
            <button type="button" onclick="openUserProfileModal()" class="pl-1 pr-2.5 sm:pr-3 py-1 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200 flex items-center gap-1.5 sm:gap-2 transition-colors max-w-[155px] sm:max-w-[200px]">
                <img src="${escapeHtml(pic)}" alt="โปรไฟล์" class="w-7 h-7 rounded-full object-cover bg-white border border-gray-200 shrink-0" onerror="this.src='${getFallbackAvatarUrl(display)}'">
                <span class="text-xs font-bold text-gray-800 truncate">${escapeHtml(display)}</span>
            </button>`;
    } else {
        wrap.innerHTML = `
            <button type="button" onclick="openGoogleLoginModal()" class="px-3 sm:px-3.5 py-1.5 rounded-full bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors">
                <i class="ph-bold ph-google-logo text-[#d91b42] text-sm"></i>
                <span>เข้าสู่ระบบ</span>
            </button>`;
    }
}

function openGoogleLoginModal() {
    if (!googleClientId) {
        showToast('ผู้ดูแลระบบยังไม่ได้ตั้งค่า Google Client ID', 'info');
        return;
    }

    const modal = document.getElementById('modal-google-login');
    const container = document.getElementById('google-signin-btn-container');
    const statusEl = document.getElementById('google-signin-status');
    modal.classList.remove('hidden');
    container.innerHTML = '';
    statusEl.textContent = '';

    if (window.google && google.accounts && google.accounts.id) {
        try {
            google.accounts.id.initialize({
                client_id: googleClientId,
                callback: handleGoogleCredentialResponse
            });
            google.accounts.id.renderButton(container, {
                theme: 'outline',
                size: 'large',
                shape: 'pill',
                text: 'signin_with',
                locale: 'th',
                width: 280
            });
        } catch (err) {
            statusEl.textContent = 'ไม่สามารถโหลดปุ่มเข้าสู่ระบบ Google ได้ กรุณารีเฟรชหน้าเว็บ';
        }
    } else {
        statusEl.textContent = 'กำลังโหลดบริการจาก Google กรุณารอสักครู่แล้วกดเปิดใหม่อีกครั้ง';
    }
}

async function handleGoogleCredentialResponse(response) {
    const statusEl = document.getElementById('google-signin-status');
    if (statusEl) statusEl.textContent = 'กำลังตรวจสอบบัญชี Google...';

    try {
        const res = await apiPost({
            action: 'googleLogin',
            idToken: response && response.credential ? response.credential : ''
        });
        if (!res || !res.success) {
            throw new Error((res && res.error) || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ');
        }

        userToken = res.userToken || '';
        currentUser = res.profile || null;
        isGoogleAdmin = Boolean(res.isAdmin);
        sessionStorage.setItem('kmsc_user_token', userToken);
        sessionStorage.setItem('kmsc_user_profile', JSON.stringify(currentUser));
        sessionStorage.setItem('kmsc_user_is_admin', isGoogleAdmin ? '1' : '0');

        if (isGoogleAdmin && res.adminToken) {
            adminToken = res.adminToken;
            adminUser = res.adminUser || { username: currentUser.email, displayName: currentUser.fullName || currentUser.googleName, role: 'admin' };
            sessionStorage.setItem('kmsc_admin_token', adminToken);
            sessionStorage.setItem('kmsc_admin_user', JSON.stringify(adminUser));
        }

        document.getElementById('modal-google-login').classList.add('hidden');
        renderHeaderUserUI();
        renderGlobalSearch();
        if (currentActivityDetail) renderActivityDetailCerts();

        showToast(`ยินดีต้อนรับ ${currentUser.nickname || currentUser.firstNameTh || currentUser.googleName || ''}`, 'success');

        const needsProfile = !currentUser.firstNameTh && !currentUser.firstNameEn && !currentUser.fullName;
        openUserProfileModal(needsProfile ? 'settings' : 'portfolio');
    } catch (err) {
        if (statusEl) statusEl.textContent = err.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ';
        showToast(err.message || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ', 'error');
    }
}

function logoutUser() {
    userToken = '';
    currentUser = null;
    isGoogleAdmin = false;
    pendingAvatarData = null;
    sessionStorage.removeItem('kmsc_user_token');
    sessionStorage.removeItem('kmsc_user_profile');
    sessionStorage.removeItem('kmsc_user_is_admin');

    if (adminToken && adminUser && String(adminUser.username || '').includes('@')) {
        adminToken = '';
        adminUser = null;
        sessionStorage.removeItem('kmsc_admin_token');
        sessionStorage.removeItem('kmsc_admin_user');
    }

    document.getElementById('modal-user-profile').classList.add('hidden');
    renderHeaderUserUI();
    renderGlobalSearch();
    if (currentActivityDetail) renderActivityDetailCerts();
    showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
}

// ================= BOOKMARK / SAVED CERTIFICATES =================

function getUserSavedCertIds() {
    if (!currentUser) return [];
    const raw = currentUser.savedCertIds;
    if (Array.isArray(raw)) return raw.map(String);
    try {
        const parsed = JSON.parse(String(raw || '[]'));
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (e) {
        return [];
    }
}

function isCertSavedByUser(certId) {
    if (!currentUser || !certId) return false;
    return getUserSavedCertIds().includes(String(certId));
}

async function toggleSaveCertToPortfolio(certId, evt) {
    if (evt) {
        evt.stopPropagation();
        evt.preventDefault();
    }
    if (!userToken || !currentUser) {
        if (googleClientId) {
            showToast('กรุณาเข้าสู่ระบบด้วย Google เพื่อเก็บเกียรติบัตรเข้าแฟ้มของคุณ', 'info');
            openGoogleLoginModal();
        } else {
            showToast('ระบบล็อกอินยังไม่พร้อมใช้งาน', 'info');
        }
        return;
    }

    try {
        const res = await apiPost({
            action: 'toggleSavedCert',
            userToken,
            data: { certId: String(certId) }
        });
        if (!res || !res.success) {
            if (res && res.userAuthError) {
                logoutUser();
                openGoogleLoginModal();
            }
            throw new Error((res && res.error) || 'บันทึกไม่สำเร็จ');
        }

        currentUser.savedCertIds = JSON.stringify(res.savedCertIds || []);
        sessionStorage.setItem('kmsc_user_profile', JSON.stringify(currentUser));
        showToast(res.message || (res.saved ? 'เก็บเข้าแฟ้มแล้ว' : 'นำออกจากแฟ้มแล้ว'), 'success');

        updatePreviewSaveBtnUI();
        renderGlobalSearch();
        if (currentActivityDetail) renderActivityDetailCerts();
        const profModal = document.getElementById('modal-user-profile');
        if (profModal && !profModal.classList.contains('hidden')) {
            renderMyPortfolioCerts();
        }
    } catch (err) {
        showToast(err.message || 'ไม่สามารถบันทึกเข้าแฟ้มได้', 'error');
    }
}

// ================= PROFILE MODAL & SETTINGS =================

function openUserProfileModal(initialTab = 'portfolio') {
    if (!currentUser || !userToken) {
        openGoogleLoginModal();
        return;
    }

    pendingAvatarData = null;
    updateProfileModalHeader();
    populateProfileForm();
    switchProfileTab(initialTab);
    document.getElementById('modal-user-profile').classList.remove('hidden');
}

function openAdminFromProfile() {
    document.getElementById('modal-user-profile').classList.add('hidden');
    enterAdminView();
}

function updateProfileModalHeader() {
    if (!currentUser) return;
    const display = currentUser.nickname || currentUser.firstNameTh || currentUser.fullName || currentUser.googleName || 'ผู้ใช้งาน';
    const pic = currentUser.picture || getFallbackAvatarUrl(display);

    const avatarImg = document.getElementById('profile-avatar-img');
    if (avatarImg) {
        avatarImg.src = pic;
        avatarImg.onerror = () => { avatarImg.src = getFallbackAvatarUrl(display); };
    }
    const nameEl = document.getElementById('profile-display-name');
    if (nameEl) nameEl.textContent = display;
    const emailEl = document.getElementById('profile-email-text');
    if (emailEl) emailEl.textContent = currentUser.email || '';

    const adminBadge = document.getElementById('profile-admin-badge');
    const adminBar = document.getElementById('profile-admin-bar');
    const canAdmin = isGoogleAdmin && Boolean(adminToken);
    if (adminBadge) adminBadge.classList.toggle('hidden', !canAdmin);
    if (adminBar) adminBar.classList.toggle('hidden', !canAdmin);

    const classText = document.getElementById('my-profile-class-text');
    if (classText) {
        const gr = formatGradeRoom(currentUser);
        classText.textContent = gr || '-';
    }
}

function switchProfileTab(tab) {
    ['portfolio', 'settings'].forEach(t => {
        const sec = document.getElementById(`profsec-${t}`);
        const btn = document.getElementById(`proftab-${t}`);
        if (!sec || !btn) return;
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

    if (tab === 'portfolio') {
        renderMyPortfolioCerts();
    } else if (tab === 'settings') {
        populateProfileForm();
    }
}

function populateProfileForm() {
    if (!currentUser) return;
    const display = currentUser.nickname || currentUser.firstNameTh || currentUser.googleName || 'U';
    const avatarPrev = document.getElementById('prof-avatar-preview');
    if (avatarPrev) {
        avatarPrev.src = (pendingAvatarData && pendingAvatarData.previewUrl) || currentUser.picture || getFallbackAvatarUrl(display);
        avatarPrev.onerror = () => { avatarPrev.src = getFallbackAvatarUrl(display); };
    }
    const avatarStatus = document.getElementById('prof-avatar-status');
    if (avatarStatus && !pendingAvatarData) {
        avatarStatus.textContent = 'เลือกรูปใหม่จากเครื่อง ระบบจะครอปและย่อขนาดให้อัตโนมัติ';
    }

    document.getElementById('prof-input-prefix').value = currentUser.prefix || '';
    document.getElementById('prof-input-fname-th').value = currentUser.firstNameTh || '';
    document.getElementById('prof-input-lname-th').value = currentUser.lastNameTh || '';
    document.getElementById('prof-input-fname-en').value = currentUser.firstNameEn || '';
    document.getElementById('prof-input-lname-en').value = currentUser.lastNameEn || '';
    document.getElementById('prof-input-nickname').value = currentUser.nickname || '';
    document.getElementById('prof-input-sid').value = currentUser.studentId || '';
    document.getElementById('prof-input-grade').value = currentUser.grade || '';
    document.getElementById('prof-input-room').value = currentUser.room || '';
    document.getElementById('prof-input-bio').value = currentUser.bio || '';
}

function cropAndCompressAvatar(file, size = 320) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                const minSide = Math.min(img.width, img.height);
                const sx = (img.width - minSide) / 2;
                const sy = (img.height - minSide) / 2;
                ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                const base64 = dataUrl.split(',')[1] || '';
                resolve({
                    base64,
                    previewUrl: dataUrl,
                    mimeType: 'image/jpeg',
                    fileName: `avatar_${Date.now()}.jpg`
                });
            };
            img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
            img.src = reader.result;
        };
        reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
        reader.readAsDataURL(file);
    });
}

async function handleProfileAvatarSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showToast('กรุณาเลือกไฟล์รูปภาพเท่านั้น', 'error');
        return;
    }

    const statusEl = document.getElementById('prof-avatar-status');
    if (statusEl) statusEl.textContent = 'กำลังปรับขนาดรูปภาพ...';

    try {
        const cropped = await cropAndCompressAvatar(file, 360);
        pendingAvatarData = cropped;
        const avatarPrev = document.getElementById('prof-avatar-preview');
        if (avatarPrev) avatarPrev.src = cropped.previewUrl;
        if (statusEl) statusEl.textContent = 'พร้อมอัปโหลดแล้ว — กด "บันทึกโปรไฟล์" ด้านล่างเพื่อยืนยัน';
    } catch (err) {
        showToast(err.message || 'ไม่สามารถประมวลผลรูปภาพได้', 'error');
        if (statusEl) statusEl.textContent = 'เลือกรูปใหม่ไม่สำเร็จ กรุณาลองอีกครั้ง';
    } finally {
        e.target.value = '';
    }
}

async function handleSaveUserProfile(e) {
    e.preventDefault();
    if (!userToken) {
        openGoogleLoginModal();
        return;
    }

    const btn = document.getElementById('btn-save-user-profile');
    btn.disabled = true;
    btn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i> กำลังบันทึก...`;

    try {
        const payloadData = {
            prefix: document.getElementById('prof-input-prefix').value.trim(),
            firstNameTh: document.getElementById('prof-input-fname-th').value.trim(),
            lastNameTh: document.getElementById('prof-input-lname-th').value.trim(),
            firstNameEn: document.getElementById('prof-input-fname-en').value.trim(),
            lastNameEn: document.getElementById('prof-input-lname-en').value.trim(),
            nickname: document.getElementById('prof-input-nickname').value.trim(),
            studentId: document.getElementById('prof-input-sid').value.trim(),
            grade: document.getElementById('prof-input-grade').value.trim(),
            room: document.getElementById('prof-input-room').value.trim(),
            bio: document.getElementById('prof-input-bio').value.trim()
        };

        if (pendingAvatarData && pendingAvatarData.base64) {
            payloadData.avatarBase64 = pendingAvatarData.base64;
            payloadData.avatarFileName = pendingAvatarData.fileName;
            payloadData.avatarMimeType = pendingAvatarData.mimeType;
        }

        const res = await apiPost({
            action: 'saveUserProfile',
            userToken,
            data: payloadData
        });

        if (!res || !res.success) {
            if (res && res.userAuthError) {
                logoutUser();
                openGoogleLoginModal();
            }
            throw new Error((res && res.error) || 'บันทึกโปรไฟล์ไม่สำเร็จ');
        }

        currentUser = res.profile || currentUser;
        pendingAvatarData = null;
        sessionStorage.setItem('kmsc_user_profile', JSON.stringify(currentUser));

        updateProfileModalHeader();
        renderHeaderUserUI();
        showToast(res.message || 'บันทึกโปรไฟล์เรียบร้อยแล้ว', 'success');
        switchProfileTab('portfolio');
    } catch (err) {
        showToast(err.message || 'บันทึกโปรไฟล์ไม่สำเร็จ', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="ph-bold ph-floppy-disk"></i> บันทึกโปรไฟล์`;
    }
}

// ================= SMART NAME MATCHING & MY PORTFOLIO =================

function normalizeNameForMatch(str) {
    return String(str || '')
        .toLowerCase()
        .replace(/^(เด็กชาย|เด็กหญิง|นางสาว|นาย|นาง|ด\.ช\.|ด\.ญ\.|น\.ส\.|ว่าที่ร้อยตรี|mr\.?|mrs\.?|ms\.?|miss)\s*/gi, '')
        .replace(/[\s_\-\.]+/g, '')
        .trim();
}

function getMatchedUserCerts() {
    if (!currentUser) return [];

    const savedSet = new Set(getUserSavedCertIds());
    const thFull = normalizeNameForMatch(`${currentUser.firstNameTh || ''}${currentUser.lastNameTh || ''}`);
    const enFull = normalizeNameForMatch(`${currentUser.firstNameEn || ''}${currentUser.lastNameEn || ''}`);
    const legacyFull = normalizeNameForMatch(currentUser.fullName || '');
    const sid = String(currentUser.studentId || '').trim();

    const targets = [thFull, enFull, legacyFull].filter(v => v.length >= 4);

    return publicCertificates
        .map(c => {
            const isBookmarked = savedSet.has(String(c.id));
            let isNameMatch = false;

            if (sid && String(c.studentId || '').trim() === sid) {
                isNameMatch = true;
            } else if (targets.length > 0 && c.recipientName) {
                const certNorm = normalizeNameForMatch(c.recipientName);
                if (certNorm) {
                    isNameMatch = targets.some(t => certNorm === t || certNorm.includes(t));
                }
            }

            if (!isBookmarked && !isNameMatch) return null;
            return { cert: c, savedOnly: isBookmarked && !isNameMatch };
        })
        .filter(Boolean);
}

function setMyPortfolioViewMode(mode) {
    myPortfolioViewMode = mode;
    const btnList = document.getElementById('btn-my-view-list');
    const btnGal = document.getElementById('btn-my-view-gallery');
    const activeCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors bg-[#d91b42] text-white shadow-sm';
    const inactiveCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors text-gray-600 hover:bg-gray-100';
    if (btnList && btnGal) {
        if (mode === 'gallery') {
            btnGal.className = activeCls;
            btnList.className = inactiveCls;
        } else {
            btnList.className = activeCls;
            btnGal.className = inactiveCls;
        }
    }
    renderMyPortfolioCerts();
}

function renderMyPortfolioCerts() {
    const listEl = document.getElementById('profile-portfolio-list');
    const countEl = document.getElementById('my-cert-total-count');
    const yearSel = document.getElementById('my-portfolio-year-filter');
    const searchInp = document.getElementById('my-portfolio-search');
    if (!listEl || !currentUser) return;

    const actMap = {};
    publicActivities.forEach(a => { actMap[a.id] = a; });

    const allMatched = getMatchedUserCerts();
    if (countEl) countEl.textContent = `${allMatched.length.toLocaleString('th-TH')} ใบ`;

    // อัปเดตตัวเลือกปีการศึกษาในแฟ้ม
    if (yearSel) {
        const prevY = yearSel.value;
        const years = Array.from(new Set(allMatched.map(m => {
            const a = actMap[m.cert.activityId];
            return a && a.year ? String(a.year).trim() : '';
        }).filter(Boolean))).sort((a, b) => Number(b) - Number(a));

        yearSel.innerHTML = `<option value="">ทุกปีการศึกษา (${allMatched.length} ใบ)</option>` +
            years.map(y => `<option value="${escapeHtml(y)}">ปีการศึกษา ${escapeHtml(y)}</option>`).join('');
        if (years.includes(prevY)) yearSel.value = prevY;
    }

    const filterYear = yearSel ? yearSel.value : '';
    const q = searchInp ? String(searchInp.value || '').trim().toLowerCase() : '';

    const filtered = allMatched.filter(m => {
        const c = m.cert;
        const a = actMap[c.activityId];
        if (filterYear && (!a || String(a.year) !== String(filterYear))) return false;
        if (!q) return true;
        const hay = `${c.recipientName || ''} ${c.certNo || ''} km ${c.certNo || ''} ${c.award || ''} ${(a && a.name) || ''}`.toLowerCase();
        return hay.includes(q);
    });

    lastMyPortfolioCerts = filtered.map(m => m.cert);

    if (filtered.length === 0) {
        const hasName = Boolean(currentUser.firstNameTh || currentUser.firstNameEn || currentUser.fullName);
        const shownName = currentUser.fullName || [currentUser.firstNameTh, currentUser.lastNameTh].filter(Boolean).join(' ') || [currentUser.firstNameEn, currentUser.lastNameEn].filter(Boolean).join(' ');
        listEl.className = 'grid grid-cols-1 gap-3';
        listEl.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-8 text-center">
                <i class="ph-duotone ph-folder-open text-4xl text-gray-300 mb-2"></i>
                <p class="text-sm font-bold text-gray-800 mb-1">
                    ${hasName ? `ยังไม่พบเกียรติบัตร${q ? 'ที่ตรงกับคำค้นหา' : `ที่ตรงกับชื่อ "${escapeHtml(shownName)}"`}` : 'ยังไม่ได้ตั้งค่าชื่อ-นามสกุลในโปรไฟล์'}
                </p>
                <p class="text-xs text-gray-400 leading-relaxed mb-3">
                    ${hasName
                        ? 'คุณสามารถกดปุ่มบุ๊กมาร์ก (🔖) บนเกียรติบัตรใบใดก็ได้เพื่อเก็บเข้าแฟ้มนี้ หรือตรวจสอบการสะกดชื่อในแท็บตั้งค่าโปรไฟล์'
                        : 'ตั้งค่าชื่อ-นามสกุล (ไทย/อังกฤษ) เพื่อให้ระบบดึงเกียรติบัตรของคุณมารวมให้อัตโนมัติ'}
                </p>
                ${!hasName ? `<button type="button" onclick="switchProfileTab('settings')" class="px-4 py-2 rounded-xl bg-[#d91b42] text-white text-xs font-bold">ไปตั้งค่าโปรไฟล์</button>` : ''}
            </div>`;
        return;
    }

    if (myPortfolioViewMode === 'gallery') {
        listEl.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';
        listEl.innerHTML = filtered.map(m => {
            const c = m.cert;
            const act = actMap[c.activityId];
            const safeId = escapeHtml(c.id).replace(/'/g, "\\'");
            const thumbUrl = getDriveThumbUrl(c.fileId, 'w800');
            return `
                <div class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
                    <div onclick="openPreviewModal('${safeId}', false, 'portfolio')" class="aspect-[1.414/1] bg-gray-100 relative overflow-hidden cursor-pointer group">
                        <img src="${escapeHtml(thumbUrl)}" alt="เกียรติบัตร" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" onerror="this.src='https://placehold.co/600x420/f1f5f9/94a3b8?text=Certificate'">
                        <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold inline-flex items-center gap-1">
                            <i class="ph-bold ph-magnifying-glass-plus"></i> ขยายดู
                        </span>
                    </div>
                    <div class="p-3 flex flex-col justify-between flex-1 gap-2">
                        <div>
                            <div class="flex items-center justify-between gap-1 mb-1">
                                ${c.certNo ? `<span class="cert-code px-2 py-0.5 rounded-full bg-red-50 text-[#d91b42] text-[10px] font-bold">KM ${escapeHtml(c.certNo)}</span>` : '<span></span>'}
                                ${act && act.year ? `<span class="text-[10px] font-bold text-gray-400">ปี ${escapeHtml(act.year)}</span>` : ''}
                            </div>
                            <p class="text-xs font-extrabold text-gray-900 line-clamp-2">${escapeHtml((act && act.name) || c.recipientName)}</p>
                        </div>
                        <div class="grid grid-cols-2 gap-1.5">
                            <button type="button" onclick="openPreviewModal('${safeId}', false, 'portfolio')" class="py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold">ดูตัวอย่าง</button>
                            <a href="${escapeHtml(getDriveDownloadUrl(c.fileId))}" target="_blank" rel="noopener" class="py-1.5 rounded-xl bg-[#d91b42] hover:bg-[#b51435] text-white text-[11px] font-bold text-center">ดาวน์โหลด</a>
                        </div>
                    </div>
                </div>`;
        }).join('');
    } else {
        listEl.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';
        listEl.innerHTML = filtered.map(m =>
            buildCertCardHTML(m.cert, actMap[m.cert.activityId], true, {
                showVerifyLink: true,
                savedBadge: m.savedOnly,
                previewSource: 'portfolio'
            })
        ).join('');
    }
}

function copyMyPortfolioSummary() {
    if (!lastMyPortfolioCerts || lastMyPortfolioCerts.length === 0) {
        showToast('ยังไม่มีรายการเกียรติบัตรให้คัดลอก', 'info');
        return;
    }

    const actMap = {};
    publicActivities.forEach(a => { actMap[a.id] = a; });

    const ownerName = (currentUser && (currentUser.fullName || [currentUser.firstNameTh, currentUser.lastNameTh].filter(Boolean).join(' ') || currentUser.googleName)) || '';
    const gr = currentUser ? formatGradeRoom(currentUser) : '';

    const lines = [
        `สรุปรายการเกียรติบัตร${ownerName ? ` — ${ownerName}` : ''}${gr ? ` (${gr})` : ''}`,
        `รวมทั้งหมด ${lastMyPortfolioCerts.length} รายการ`,
        ''
    ];

    lastMyPortfolioCerts.forEach((c, idx) => {
        const act = actMap[c.activityId];
        const actName = act ? act.name : '-';
        const yearStr = act && act.year ? ` (ปีการศึกษา ${act.year})` : '';
        const awardStr = c.award ? ` | ${c.award}` : '';
        const noStr = c.certNo ? ` [KM ${c.certNo}]` : '';
        lines.push(`${idx + 1}. ${actName}${awardStr}${yearStr}${noStr}`);
    });

    const ta = document.createElement('textarea');
    ta.value = lines.join('\n');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast('คัดลอกรายการเกียรติบัตรเรียบร้อยแล้ว', 'success');
    } catch (e) {
        showToast('ไม่สามารถคัดลอกได้', 'error');
    }
    ta.remove();
}

function printMyCertSummary() {
    if (!lastMyPortfolioCerts || lastMyPortfolioCerts.length === 0) {
        showToast('ยังไม่มีรายการเกียรติบัตรสำหรับพิมพ์', 'info');
        return;
    }

    const actMap = {};
    publicActivities.forEach(a => { actMap[a.id] = a; });

    const ownerName = (currentUser && (currentUser.fullName || [currentUser.firstNameTh, currentUser.lastNameTh].filter(Boolean).join(' ') || currentUser.googleName)) || '-';
    const ownerEn = (currentUser && [currentUser.firstNameEn, currentUser.lastNameEn].filter(Boolean).join(' ')) || '';
    const gr = (currentUser && formatGradeRoom(currentUser)) || '-';
    const sid = (currentUser && currentUser.studentId) || '-';
    const todayText = formatThaiDateDisplay(new Date().toISOString());

    const rowsHtml = lastMyPortfolioCerts.map((c, idx) => {
        const act = actMap[c.activityId];
        return `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td style="font-family:'JetBrains Mono',monospace; white-space:nowrap;">${c.certNo ? `KM ${escapeHtml(c.certNo)}` : '-'}</td>
                <td><strong>${escapeHtml((act && act.name) || '-')}</strong></td>
                <td>${escapeHtml(c.award || '-')}</td>
                <td style="text-align:center;">${escapeHtml((act && act.year) || '-')}</td>
                <td>${escapeHtml(formatThaiDateDisplay(c.issueDate) || '-')}</td>
            </tr>`;
    }).join('');

    const win = window.open('', '_blank');
    if (!win) {
        showToast('กรุณาอนุญาตป๊อปอัปเพื่อเปิดหน้าพิมพ์ / บันทึก PDF', 'info');
        return;
    }

    win.document.write(`<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<title>ใบสรุปรายการเกียรติบัตร - ${escapeHtml(ownerName)}</title>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@600&family=Noto+Sans+Thai:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
    body { font-family: 'Noto Sans Thai', sans-serif; color: #1e293b; margin: 28px; font-size: 13px; }
    .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #d91b42; padding-bottom: 12px; margin-bottom: 18px; }
    .header h1 { margin: 0; font-size: 18px; color: #d91b42; }
    .header p { margin: 2px 0 0; font-size: 11px; color: #64748b; }
    .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .footer { margin-top: 18px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    .no-print { margin-bottom: 14px; text-align: right; }
    .no-print button { background: #d91b42; color: #fff; border: none; border-radius: 8px; padding: 8px 16px; font-family: inherit; font-weight: 700; cursor: pointer; }
    @media print { .no-print { display: none; } body { margin: 12mm; } }
</style>
</head>
<body>
    <div class="no-print"><button onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button></div>
    <div class="header">
        <div>
            <h1>ใบสรุปรายการเกียรติบัตร</h1>
            <p>ระบบคลังเกียรติบัตรออนไลน์ • สภานักเรียนโรงเรียนคำม่วง</p>
        </div>
        <div style="text-align:right; font-size:11px; color:#64748b;">
            พิมพ์เมื่อ: ${escapeHtml(todayText)}<br>
            จำนวนทั้งหมด: <strong>${lastMyPortfolioCerts.length} รายการ</strong>
        </div>
    </div>
    <div class="meta">
        <div><strong>ชื่อ-นามสกุล:</strong> ${escapeHtml(ownerName)}${ownerEn ? ` (${escapeHtml(ownerEn)})` : ''}</div>
        <div><strong>ระดับชั้น / ห้อง:</strong> ${escapeHtml(gr)}</div>
        <div><strong>เลขประจำตัวนักเรียน:</strong> ${escapeHtml(sid)}</div>
        <div><strong>อีเมล:</strong> ${escapeHtml((currentUser && currentUser.email) || '-')}</div>
    </div>
    <table>
        <thead>
            <tr>
                <th style="width:36px; text-align:center;">ที่</th>
                <th style="width:115px;">รหัสเกียรติบัตร</th>
                <th>ชื่อกิจกรรม</th>
                <th style="width:140px;">รางวัล / ประเภท</th>
                <th style="width:70px; text-align:center;">ปีการศึกษา</th>
                <th style="width:115px;">วันที่ออก</th>
            </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
    </table>
    <div class="footer">
        <span>ตรวจสอบความถูกต้องรายใบได้ที่ระบบคลังเกียรติบัตรออนไลน์ โรงเรียนคำม่วง</span>
        <span>© 2026 Student Council Of Khammuang School</span>
    </div>
</body>
</html>`);
    win.document.close();
}
