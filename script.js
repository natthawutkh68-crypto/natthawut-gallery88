const API_URL = 'https://script.google.com/macros/s/AKfycbwUWJ3A9oDoNqEWUhnsBslP3_FZG0E1fDQjbnnoLJsmIjPtwFI1kUvYhJXgZolNXSb3wQ/exec';

// ===== ค่าเริ่มต้นของชื่อแบรนด์และช่างภาพ (แก้ตรงนี้ได้โดยตรง) =====
const DEFAULT_BRAND_MAIN = 'NATTHAWUT';
const DEFAULT_BRAND_SUB = '.KH';
const DEFAULT_PHOTOGRAPHER = 'NATTHAWUT PHOTO';

const urlParams = new URLSearchParams(window.location.search);
const currentJobSlug = urlParams.get('job') || '';
const currentAlbumId = urlParams.get('album') || '';
const customTitle = urlParams.get('title') || '';

let allPhotos = [];
let renderedCount = 0;
const BATCH_SIZE = 36; // วาดครั้งละ 36 รูป รองรับ 700+ รูปได้ลื่นบนมือถือ
let isAppending = false;

let currentLightboxIndex = 0;
let currentDriveUrl = currentAlbumId ? `https://drive.google.com/drive/folders/${currentAlbumId}` : '';

const galleryEl = document.getElementById('gallery');
const heroTitleEl = document.querySelector('.hero-title');
const photoCounter = document.getElementById('photoCounter');
const driveFallbackBtn = document.getElementById('driveFallbackBtn');

// ตัวตรวจจับการเลื่อนหน้าจอ (Infinite Scroll Sentinel)
const sentinel = document.createElement('div');
sentinel.id = 'loadMoreSentinel';
sentinel.style.cssText = 'width: 100%; height: 64px; display: flex; justify-content: center; align-items: center; color: #7E7175; font-size: 0.86rem;';

/* ================= จัดการชื่อแบรนด์ & ชื่อช่างภาพ (2 จุด) ================= */
function applyBranding() {
  const brandMain = localStorage.getItem('gallery_brand_main') || DEFAULT_BRAND_MAIN;
  const brandSub = localStorage.getItem('gallery_brand_sub') !== null
    ? localStorage.getItem('gallery_brand_sub')
    : DEFAULT_BRAND_SUB;
  const photographer = localStorage.getItem('gallery_photographer') || DEFAULT_PHOTOGRAPHER;

  const navBrandEl = document.getElementById('navBrand');
  const footerLogoEl = document.getElementById('footerLogo');
  const footerPhotographerEl = document.getElementById('footerPhotographer');

  if (navBrandEl) {
    navBrandEl.textContent = brandMain;
    if (brandSub) {
      const span = document.createElement('span');
      span.textContent = brandSub;
      navBrandEl.appendChild(span);
    }
  }
  if (footerLogoEl) footerLogoEl.textContent = photographer;
  if (footerPhotographerEl) footerPhotographerEl.textContent = photographer;
}

window.addEventListener('DOMContentLoaded', () => {
  applyBranding();
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    document.getElementById('iosHintBar')?.classList.remove('hidden');
  }
  fetchPhotos();
});

/* ================= ฟังก์ชันเปิดในเบราว์เซอร์อื่น ================= */
function openInExternalBrowser() {
  const currentUrl = window.location.href;
  const ua = navigator.userAgent || '';

  if (/Line/i.test(ua)) {
    const sep = currentUrl.includes('?') ? '&' : '?';
    window.location.href = currentUrl + sep + 'openExternalBrowser=1';
    return;
  }

  if (/Android/i.test(ua)) {
    const cleanUrl = currentUrl.replace(/^https?:\/\//, '');
    window.location.href = `intent://${cleanUrl}#Intent;scheme=https;package=com.android.chrome;end`;
    return;
  }

  if (navigator.share) {
    navigator.share({
      title: document.title,
      url: currentUrl
    }).catch(() => {});
  } else {
    copyCurrentPageLink();
  }
}

function copyCurrentPageLink() {
  navigator.clipboard.writeText(window.location.href)
    .then(() => {
      alert('คัดลอกลิงก์แล้ว! นำไปวางเปิดใน Safari หรือ Chrome ได้เลยครับ');
    })
    .catch(() => {
      prompt('คัดลอกลิงก์ด้านล่างไปเปิดใน Safari หรือ Chrome:', window.location.href);
    });
}

document.getElementById('openExternalBtn')?.addEventListener('click', openInExternalBrowser);
document.getElementById('copyLinkHeroBtn')?.addEventListener('click', copyCurrentPageLink);

/* ================= ดึงข้อมูลรูปภาพ ================= */
async function fetchPhotos() {
  try {
    sessionStorage.clear();
    let fetchUrl = API_URL;
    if (currentJobSlug) {
      fetchUrl = `${API_URL}?job=${encodeURIComponent(currentJobSlug)}`;
    } else if (currentAlbumId) {
      fetchUrl = `${API_URL}?folderId=${currentAlbumId}`;
    }

    const res = await fetch(fetchUrl);
    const data = await res.json();

    if (data.error) {
      photoCounter.innerText = data.error;
      galleryEl.innerHTML = `<div class="empty-state">${data.error}</div>`;
      return;
    }

    applyAlbumData(data);
  } catch (err) {
    if (allPhotos.length === 0) {
      photoCounter.innerText = 'ไม่สามารถเชื่อมต่ออัลบั้มได้';
      galleryEl.innerHTML = `<div class="empty-state">เกิดข้อผิดพลาดในการโหลดรูปภาพ กรุณารีเฟรชหน้าเว็บอีกครั้ง</div>`;
    }
    console.error(err);
  }
}

function applyAlbumData(data) {
  allPhotos = data.photos || [];
  const brandMain = localStorage.getItem('gallery_brand_main') || DEFAULT_BRAND_MAIN;
  if (customTitle) {
    heroTitleEl.innerText = customTitle;
    document.title = `${customTitle} — ${brandMain} Gallery`;
  } else if (data.albumName) {
    heroTitleEl.innerText = data.albumName;
    document.title = `${data.albumName} — ${brandMain} Gallery`;
  }

  if (data.driveUrl) {
    currentDriveUrl = data.driveUrl;
    driveFallbackBtn.href = currentDriveUrl;
    driveFallbackBtn.classList.remove('hidden');
  }

  photoCounter.innerText = `ทั้งหมด ${allPhotos.length} ภาพ • แตะที่รูปเพื่อขยายหรือกดดาวน์โหลด`;

  galleryEl.innerHTML = '';
  renderedCount = 0;

  if (allPhotos.length === 0) {
    galleryEl.innerHTML = `<div class="empty-state">ไม่พบรูปภาพในอัลบั้มนี้</div>`;
    return;
  }

  appendNextBatch();
  galleryEl.parentNode.appendChild(sentinel);
  setupInfiniteScroll();
}

function appendNextBatch() {
  if (isAppending || renderedCount >= allPhotos.length) return;
  isAppending = true;

  const end = Math.min(renderedCount + BATCH_SIZE, allPhotos.length);
  const fragment = document.createDocumentFragment();

  for (let i = renderedCount; i < end; i++) {
    const photo = allPhotos[i];
    const tier1Url = `https://lh3.googleusercontent.com/d/${photo.id}=w450`;
    const tier2Url = `https://drive.google.com/uc?export=view&id=${photo.id}`;

    const item = document.createElement('div');
    item.className = 'photo-item';
    item.onclick = () => openLightbox(i);

    const img = document.createElement('img');
    img.src = tier1Url;
    img.alt = photo.name;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onerror = function () {
      if (!this.dataset.triedTier2) {
        this.dataset.triedTier2 = 'true';
        this.src = tier2Url;
      } else {
        loadFallbackBase64(this, photo.id);
      }
    };

    const btn = document.createElement('button');
    btn.className = 'quick-dl-btn';
    btn.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
      </svg>
      <span>โหลด</span>
    `;
    btn.onclick = (e) => {
      e.stopPropagation();
      directDownload(photo.id, photo.name, btn);
    };

    item.appendChild(img);
    item.appendChild(btn);
    fragment.appendChild(item);
  }

  galleryEl.appendChild(fragment);
  renderedCount = end;

  if (renderedCount >= allPhotos.length) {
    sentinel.innerText = `แสดงครบทั้ง ${allPhotos.length} ภาพแล้ว`;
  } else {
    sentinel.innerText = `กำลังโหลดภาพเพิ่มเติม (${renderedCount} / ${allPhotos.length})...`;
  }

  isAppending = false;
}

function setupInfiniteScroll() {
  if (!('IntersectionObserver' in window)) {
    while (renderedCount < allPhotos.length) appendNextBatch();
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      appendNextBatch();
    }
  }, { rootMargin: '700px 0px' });

  observer.observe(sentinel);
}

async function loadFallbackBase64(imgElement, fileId) {
  if (imgElement.dataset.fallbackDone) return;
  imgElement.dataset.fallbackDone = 'true';
  try {
    const res = await fetch(`${API_URL}?action=getBase64&id=${fileId}`);
    const data = await res.json();
    if (data.base64) {
      imgElement.src = data.base64;
    }
  } catch (err) {
    console.warn('Fallback failed for:', fileId);
  }
}

/* ================= ระบบดาวน์โหลด (รองรับ iPhone บันทึกลงแอป Photos) ================= */
function base64ToBlob(base64Data) {
  const parts = base64Data.split(';base64,');
  const contentType = parts[0].split(':')[1] || 'image/jpeg';
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);
  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }
  return new Blob([uInt8Array], { type: contentType });
}

async function directDownload(fileId, fileName, btnElement) {
  const originalHTML = btnElement.innerHTML;
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const safeName = fileName || 'photo.jpg';

  btnElement.innerHTML = `<span>กำลังเตรียมรูป...</span>`;
  btnElement.disabled = true;

  try {
    const res = await fetch(`${API_URL}?action=getBase64&id=${fileId}`);
    const data = await res.json();

    if (!data.base64) {
      throw new Error('No base64 data');
    }

    const blob = base64ToBlob(data.base64);
    const file = new File([blob], safeName, { type: blob.type || 'image/jpeg' });

    if (isIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: safeName
        });
        return;
      } catch (shareErr) {
        if (shareErr.name === 'AbortError') return;

        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = safeName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        return;
      }
    }

    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error(err);
      window.open(`https://drive.google.com/uc?export=view&id=${fileId}`, '_blank', 'noopener,noreferrer');
    }
  } finally {
    btnElement.innerHTML = originalHTML;
    btnElement.disabled = false;
  }
}

/* ================= Lightbox + Preload ภาพถัดไป ================= */
const lightbox = document.getElementById('lightbox');
const lightboxBody = document.getElementById('lightboxBody');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxName = document.getElementById('lightboxName');
const lightboxCounter = document.getElementById('lightboxCounter');
const lightboxDownloadBtn = document.getElementById('lightboxDownloadBtn');

function openLightbox(index) {
  if (!allPhotos[index]) return;
  currentLightboxIndex = index;
  updateLightboxContent();
  lightbox.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function preloadImage(index) {
  const photo = allPhotos[index];
  if (!photo) return;
  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.src = `https://lh3.googleusercontent.com/d/${photo.id}=w1400`;
}

function updateLightboxContent() {
  const photo = allPhotos[currentLightboxIndex];
  if (!photo) return;

  lightboxImg.style.opacity = '0.4';
  lightboxImg.dataset.fallbackDone = '';
  lightboxImg.onerror = () => loadFallbackBase64(lightboxImg, photo.id);
  lightboxImg.src = `https://lh3.googleusercontent.com/d/${photo.id}=w1400`;
  lightboxImg.onload = () => { lightboxImg.style.opacity = '1'; };

  lightboxName.innerText = photo.name;
  lightboxCounter.innerText = `${currentLightboxIndex + 1} / ${allPhotos.length}`;
  lightboxDownloadBtn.onclick = () => directDownload(photo.id, photo.name, lightboxDownloadBtn);

  if (allPhotos.length > 1) {
    preloadImage((currentLightboxIndex + 1) % allPhotos.length);
    preloadImage((currentLightboxIndex - 1 + allPhotos.length) % allPhotos.length);
  }
}

function showPrevPhoto() {
  if (allPhotos.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex - 1 + allPhotos.length) % allPhotos.length;
  updateLightboxContent();
}

function showNextPhoto() {
  if (allPhotos.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex + 1) % allPhotos.length;
  updateLightboxContent();
}

function closeLightboxModal() {
  lightbox.classList.add('hidden');
  document.body.style.overflow = '';
}

document.getElementById('prevPhotoBtn').onclick = (e) => { e.stopPropagation(); showPrevPhoto(); };
document.getElementById('nextPhotoBtn').onclick = (e) => { e.stopPropagation(); showNextPhoto(); };
document.getElementById('closeLightbox').onclick = closeLightboxModal;

lightbox.onclick = (e) => {
  if (e.target === lightbox || e.target === lightboxBody) closeLightboxModal();
};

document.addEventListener('keydown', (e) => {
  if (lightbox.classList.contains('hidden')) return;
  if (e.key === 'ArrowLeft') showPrevPhoto();
  if (e.key === 'ArrowRight') showNextPhoto();
  if (e.key === 'Escape') closeLightboxModal();
});

let touchStartX = 0;
lightboxBody.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
lightboxBody.addEventListener('touchend', (e) => {
  const touchEndX = e.changedTouches[0].screenX;
  const diff = touchStartX - touchEndX;
  if (Math.abs(diff) > 45) {
    if (diff > 0) showNextPhoto();
    else showPrevPhoto();
  }
}, { passive: true });

/* ================= บังคับเปิด Chrome / Safari เมื่อเปิดผ่าน IG/FB/LINE ================= */
(function forceExternalBrowserGate() {
  const ua = navigator.userAgent || navigator.vendor || window.opera;
  const isInApp = /FBAN|FBAV|Instagram|Line/i.test(ua);
  if (!isInApp) return;

  const isAndroid = /Android/i.test(ua);
  const currentUrl = window.location.href;
  const intentUrl = `intent://${currentUrl.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`;
  if (isAndroid) window.location.href = intentUrl;

  const gate = document.createElement('div');
  gate.style.cssText = `
    position: fixed; inset: 0; z-index: 99999;
    background: rgba(253, 248, 249, 0.99);
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    padding: 30px; text-align: center; font-family: 'Prompt', sans-serif; color: #2A2426;
  `;

  if (isAndroid) {
    gate.innerHTML = `
      <div style="max-width: 360px;">
        <div style="font-size: 3rem; margin-bottom: 12px;">🌸</div>
        <h2 style="font-size: 1.35rem; margin-bottom: 10px; color: #C8647D;">เปิดใน Chrome เพื่อดาวน์โหลดรูป</h2>
        <p style="font-size: 0.92rem; color: #7E7175; margin-bottom: 24px; line-height: 1.6;">แอปนี้ไม่รองรับการบันทึกรูปภาพลงเครื่อง กรุณากดปุ่มด้านล่างเพื่อเปิดอัลบั้มใน Google Chrome</p>
        <a href="${intentUrl}" style="display: inline-block; width: 100%; padding: 14px 24px; background: #2A2426; color: #FFF; border-radius: 100px; text-decoration: none; font-weight: 600; font-size: 1rem; margin-bottom: 12px;">เปิดใน Google Chrome</a>
        ${currentDriveUrl ? `<a href="${currentDriveUrl}" style="display: inline-block; font-size: 0.85rem; color: #C8647D; text-decoration: underline;">หรือเปิดโฟลเดอร์ Google Drive สำรอง</a>` : ''}
      </div>`;
  } else {
    gate.innerHTML = `
      <div style="position: absolute; top: 18px; right: 24px; font-size: 2.2rem; color: #C8647D;">↗️</div>
      <div style="max-width: 340px;">
        <div style="font-size: 3rem; margin-bottom: 12px;">🌸</div>
        <h2 style="font-size: 1.35rem; margin-bottom: 10px; color: #C8647D;">เปิดใน Safari เพื่อดาวน์โหลดรูป</h2>
        <p style="font-size: 0.95rem; color: #2A2426; margin-bottom: 16px; line-height: 1.6;">1. แตะที่ปุ่ม <b>•••</b> มุมขวาบน<br>2. เลือก <b>"เปิดในเบราว์เซอร์"</b> หรือ <b>"Open in Safari"</b></p>
        <button onclick="openInExternalBrowser()" style="display: inline-block; width: 100%; padding: 12px 20px; background: #2A2426; color: #FFF; border: none; border-radius: 100px; font-size: 0.95rem; font-family: inherit; margin-bottom: 12px; cursor: pointer;">เปิดในเบราว์เซอร์อื่น</button>
        ${currentDriveUrl ? `<a href="${currentDriveUrl}" style="display: inline-block; margin-top: 6px; font-size: 0.85rem; color: #C8647D; text-decoration: underline;">หรือเปิดโฟลเดอร์ Google Drive สำรอง</a>` : ''}
      </div>`;
  }
  document.body.appendChild(gate);
})();

/* ================= ระบบ Admin ในหน้าเดียว ================= */
const ADMIN_PASSWORD = '071249';

const openAdminBtn = document.getElementById('openAdminBtn');
const closeAdminBtn = document.getElementById('closeAdminBtn');
const adminModal = document.getElementById('adminModal');
const adminLoginSection = document.getElementById('adminLoginSection');
const adminPanelSection = document.getElementById('adminPanelSection');
const adminPassInput = document.getElementById('adminPassInput');
const adminPassError = document.getElementById('adminPassError');
const adminLoginBtn = document.getElementById('adminLoginBtn');
const slugInput = document.getElementById('slugInput');
const driveInput = document.getElementById('driveInput');
const titleInput = document.getElementById('titleInput');
const generateLinkBtn = document.getElementById('generateLinkBtn');
const adminResultBox = document.getElementById('adminResultBox');
const adminResultUrl = document.getElementById('adminResultUrl');
const copyResultBtn = document.getElementById('copyResultBtn');
const goResultBtn = document.getElementById('goResultBtn');

const brandMainInput = document.getElementById('brandMainInput');
const brandSubInput = document.getElementById('brandSubInput');
const photographerInput = document.getElementById('photographerInput');
const saveBrandingBtn = document.getElementById('saveBrandingBtn');
const brandingSavedMsg = document.getElementById('brandingSavedMsg');

if (openAdminBtn) {
  openAdminBtn.addEventListener('click', () => {
    adminModal.classList.remove('hidden');
    adminPassInput.value = '';
    adminPassError.classList.add('hidden');
    brandingSavedMsg?.classList.add('hidden');
    if (brandMainInput) brandMainInput.value = localStorage.getItem('gallery_brand_main') || DEFAULT_BRAND_MAIN;
    if (brandSubInput) brandSubInput.value = localStorage.getItem('gallery_brand_sub') !== null ? localStorage.getItem('gallery_brand_sub') : DEFAULT_BRAND_SUB;
    if (photographerInput) photographerInput.value = localStorage.getItem('gallery_photographer') || DEFAULT_PHOTOGRAPHER;
    adminPassInput.focus();
  });
}

if (closeAdminBtn) {
  closeAdminBtn.addEventListener('click', () => {
    adminModal.classList.add('hidden');
  });
}

adminModal?.addEventListener('click', (e) => {
  if (e.target === adminModal) adminModal.classList.add('hidden');
});

function checkAdminPassword() {
  if (adminPassInput.value === ADMIN_PASSWORD) {
    adminLoginSection.classList.add('hidden');
    adminPanelSection.classList.remove('hidden');
    adminPassError.classList.add('hidden');
  } else {
    adminPassError.classList.remove('hidden');
  }
}

adminLoginBtn?.addEventListener('click', checkAdminPassword);
adminPassInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') checkAdminPassword();
});

saveBrandingBtn?.addEventListener('click', () => {
  const newMain = brandMainInput.value.trim() || DEFAULT_BRAND_MAIN;
  const newSub = brandSubInput.value.trim();
  const newPhotographer = photographerInput.value.trim() || DEFAULT_PHOTOGRAPHER;

  localStorage.setItem('gallery_brand_main', newMain);
  localStorage.setItem('gallery_brand_sub', newSub);
  localStorage.setItem('gallery_photographer', newPhotographer);

  applyBranding();
  if (brandingSavedMsg) {
    brandingSavedMsg.classList.remove('hidden');
    setTimeout(() => brandingSavedMsg.classList.add('hidden'), 2500);
  }
});

function extractFolderId(input) {
  input = input.trim();
  const match = input.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  const matchId = input.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId && matchId[1]) return matchId[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(input)) return input;
  return '';
}

generateLinkBtn?.addEventListener('click', async () => {
  const folderId = extractFolderId(driveInput.value);
  const titleVal = titleInput.value.trim();
  const slugVal = slugInput ? slugInput.value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') : '';

  if (!folderId) {
    alert('กรุณาวางลิงก์โฟลเดอร์ Google Drive หรือ Folder ID ให้ถูกต้องครับ');
    return;
  }

  const baseUrl = window.location.origin + window.location.pathname;

  if (slugInput && slugVal) {
    generateLinkBtn.disabled = true;
    generateLinkBtn.innerText = 'กำลังบันทึกลง Google Sheets...';
    try {
      const saveUrl = `${API_URL}?action=saveJob&pass=${encodeURIComponent(ADMIN_PASSWORD)}&slug=${encodeURIComponent(slugVal)}&folderId=${encodeURIComponent(folderId)}&title=${encodeURIComponent(titleVal)}`;
      const res = await fetch(saveUrl);
      const data = await res.json();

      if (data.error) {
        alert(data.error);
      } else {
        const finalUrl = `${baseUrl}?job=${data.slug}`;
        adminResultUrl.innerText = finalUrl;
        goResultBtn.href = finalUrl;
        adminResultBox.classList.remove('hidden');
      }
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ Google Sheets');
      console.error(err);
    } finally {
      generateLinkBtn.disabled = false;
      generateLinkBtn.innerText = 'บันทึกและสร้างลิงก์สั้น';
    }
    return;
  }

  const params = new URLSearchParams();
  params.set('album', folderId);
  if (titleVal) params.set('title', titleVal);

  const finalUrl = `${baseUrl}?${params.toString()}`;
  adminResultUrl.innerText = finalUrl;
  goResultBtn.href = finalUrl;
  adminResultBox.classList.remove('hidden');
});

copyResultBtn?.addEventListener('click', () => {
  navigator.clipboard.writeText(adminResultUrl.innerText).then(() => {
    const oldText = copyResultBtn.innerText;
    copyResultBtn.innerText = 'คัดลอกแล้ว!';
    setTimeout(() => { copyResultBtn.innerText = oldText; }, 2000);
  });
});