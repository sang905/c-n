// ==========================
// DOM ELEMENTS
// ==========================
const productNameInput = document.getElementById('productName');
const tareWeightInput = document.getElementById('tareWeight');
const lotNumberInput = document.getElementById('lotNumber');
const rememberConfigCheckbox = document.getElementById('rememberConfig');

const btnCaptureScale = document.getElementById('btnCaptureScale');
const btnCaptureLot = document.getElementById('btnCaptureLot');
const fileScaleInput = document.getElementById('fileScale');
const fileLotInput = document.getElementById('fileLot');

const scalePreviewImg = document.getElementById('scalePreview');
const lotPreviewImg = document.getElementById('lotPreview');
const scalePreviewText = document.getElementById('scalePreviewText');
const lotPreviewText = document.getElementById('lotPreviewText');

const grossWeightInput = document.getElementById('grossWeight');
const netWeightInput = document.getElementById('netWeight');
const btnRecalc = document.getElementById('btnRecalc');

const btnExport = document.getElementById('btnExport');
const downloadLink = document.getElementById('downloadLink');

const scaleStatus = document.getElementById('scaleStatus');
const lotStatus = document.getElementById('lotStatus');
const exportStatus = document.getElementById('exportStatus');

const historyDateInput = document.getElementById('historyDate');
const btnViewHistory = document.getElementById('btnViewHistory');
const btnExportPDF = document.getElementById('btnExportPDF');
const btnClearDay = document.getElementById('btnClearDay');
const historyContainer = document.getElementById('historyContainer');

const composeCanvas = document.getElementById('composeCanvas');
const ctx = composeCanvas.getContext('2d');

let scaleImage = null;
let lotImage = null;

// ==========================
// LOCALSTORAGE: CONFIG & LOG
// ==========================
const CONFIG_KEY = 'weighAppConfig';
const LOG_KEY = 'weighAppLog';

function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return;
    const cfg = JSON.parse(raw);
    if (cfg.productName) productNameInput.value = cfg.productName;
    if (cfg.tareWeight) tareWeightInput.value = cfg.tareWeight;
  } catch (e) {
    console.warn('Không đọc được config:', e);
  }
}

function saveConfig() {
  if (!rememberConfigCheckbox.checked) return;
  const cfg = {
    productName: productNameInput.value.trim(),
    tareWeight: tareWeightInput.value.trim(),
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

function getLogs() {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    return JSON.parse(raw) || [];
  } catch (e) {
    console.warn('Không đọc được log:', e);
    return [];
  }
}

function saveLogs(logs) {
  localStorage.setItem(LOG_KEY, JSON.stringify(logs));
}

function addLogEntry(entry) {
  const logs = getLogs();
  logs.push(entry);
  saveLogs(logs);
}

function deleteLogById(id) {
  const logs = getLogs().filter(l => l.id !== id);
  saveLogs(logs);
}

function clearLogsByDate(dateStr) {
  const logs = getLogs().filter(l => l.date !== dateStr);
  saveLogs(logs);
}

loadConfig();

// Set default ngày lịch sử = hôm nay
(function setDefaultHistoryDate() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  historyDateInput.value = `${yyyy}-${mm}-${dd}`;
})();

// ==========================
// TÍNH NET = GROSS - TARE
// ==========================
function recalcNet() {
  const gross = parseFloat((grossWeightInput.value || '').toString().replace(',', '.')) || 0;
  const tare  = parseFloat((tareWeightInput.value || '').toString().replace(',', '.')) || 0;
  let net = gross - tare;
  if (net < 0) net = 0;
  netWeightInput.value = net.toFixed(3);
}

btnRecalc.addEventListener('click', recalcNet);
tareWeightInput.addEventListener('change', recalcNet);
grossWeightInput.addEventListener('change', recalcNet);

// ==========================
// BUTTON EVENT: CHỌN / CHỤP ẢNH
// ==========================
btnCaptureScale.addEventListener('click', () => fileScaleInput.click());
btnCaptureLot.addEventListener('click', () => fileLotInput.click());

fileScaleInput.addEventListener('change', (e) => handleImageSelect(e, 'scale'));
fileLotInput.addEventListener('change', (e) => handleImageSelect(e, 'lot'));

function handleImageSelect(event, type) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      if (type === 'scale') {
        scaleImage = img;
        scalePreviewImg.src = img.src;
        scalePreviewImg.style.display = 'block';
        scalePreviewText.style.display = 'none';
        runOcrOnImage(img, 'scale');
      } else {
        lotImage = img;
        lotPreviewImg.src = img.src;
        lotPreviewImg.style.display = 'block';
        lotPreviewText.style.display = 'none';
        runOcrOnImage(img, 'lot');
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// ==========================
// OCR BẰNG TESSERACT
// ==========================
async function runOcrOnImage(img, type) {
  try {
    if (type === 'scale') {
      scaleStatus.textContent = 'Đang nhận diện số kg từ ảnh...';
      scaleStatus.className = 'status-bar';
    } else {
      lotStatus.textContent = 'Đang nhận diện số lô từ ảnh...';
      lotStatus.className = 'status-bar';
    }

    const tmpCanvas = document.createElement('canvas');
    const tmpCtx = tmpCanvas.getContext('2d');

    const maxWidth = 640;
    let w = img.width;
    let h = img.height;
    if (w > maxWidth) {
      const ratio = maxWidth / w;
      w = maxWidth;
      h = h * ratio;
    }

    tmpCanvas.width = w;
    tmpCanvas.height = h;
    tmpCtx.drawImage(img, 0, 0, w, h);

    const result = await Tesseract.recognize(tmpCanvas, 'eng', {});
    let text = (result.data.text || '').trim();
    text = text.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();

    if (type === 'scale') {
      scaleStatus.textContent = text ? `OCR: "${text}" (có thể sửa tay)` : 'Không đọc được rõ. Nhập tay.';
      if (text) {
        const match = text.match(/[\d.,]+/);
        const val = match ? match[0] : text;
        grossWeightInput.value = val;
        recalcNet();
      }
      scaleStatus.classList.add(text ? 'status-ok' : 'status-error');
    } else {
      lotStatus.textContent = text ? `OCR: "${text}" (có thể sửa tay)` : 'Không đọc được rõ. Nhập tay.';
      if (text) {
        lotNumberInput.value = text;
      }
      lotStatus.classList.add(text ? 'status-ok' : 'status-error');
    }
  } catch (err) {
    console.error('OCR error:', err);
    if (type === 'scale') {
      scaleStatus.textContent = 'Lỗi OCR, hãy nhập tay.';
      scaleStatus.classList.add('status-error');
    } else {
      lotStatus.textContent = 'Lỗi OCR, hãy nhập tay.';
      lotStatus.classList.add('status-error');
    }
  }
}

// ==========================
// GHÉP ẢNH & THÊM TEXT + LƯU LOG
// ==========================
btnExport.addEventListener('click', () => {
  exportStatus.textContent = '';
  exportStatus.className = 'status-bar';

  const productName = productNameInput.value.trim();
  const tareWeight = tareWeightInput.value.trim();
  const lotNumber = lotNumberInput.value.trim();
  const grossWeight = grossWeightInput.value.trim();
  const netWeight = netWeightInput.value.trim();

  if (!productName || !lotNumber || !grossWeight) {
    exportStatus.textContent = 'Vui lòng nhập đủ Tên sản phẩm, Số lô, Trọng lượng tổng.';
    exportStatus.classList.add('status-error');
    return;
  }

  if (!scaleImage || !lotImage) {
    exportStatus.textContent = 'Bạn chưa chọn/chụp đủ 2 ảnh (màn cân & số lô).';
    exportStatus.classList.add('status-error');
    return;
  }

  saveConfig();

  const now = new Date();
  const dateTimeStr = now.toLocaleString('vi-VN');
  const fileTimeStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);

  const targetWidth = 600;
  const imgHeight = 260;
  const infoHeight = 160;

  composeCanvas.width = targetWidth;
  composeCanvas.height = imgHeight * 2 + infoHeight;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, composeCanvas.width, composeCanvas.height);

  function drawScaled(img, yPos) {
    const ratio = Math.min(targetWidth / img.width, imgHeight / img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    const x = (targetWidth - w) / 2;
    ctx.drawImage(img, x, yPos, w, h);
  }

  drawScaled(scaleImage, 0);
  drawScaled(lotImage, imgHeight);

  const textStartY = imgHeight * 2 + 16;
  const xMargin = 14;
  ctx.fillStyle = '#000';
  ctx.font = 'bold 16px system-ui';

  ctx.fillText(`Tên sản phẩm: ${productName}`, xMargin, textStartY);
  ctx.font = '14px system-ui';
  ctx.fillText(`Số lô: ${lotNumber}`, xMargin, textStartY + 22);
  ctx.fillText(`Trọng lượng tổng: ${grossWeight} kg`, xMargin, textStartY + 44);
  ctx.fillText(`Trọng lượng bì: ${tareWeight || '0'} kg`, xMargin, textStartY + 66);
  ctx.fillText(`Trọng lượng tinh: ${netWeight || '0'} kg`, xMargin, textStartY + 88);
  ctx.fillText(`Ngày giờ: ${dateTimeStr}`, xMargin, textStartY + 110);

  const dataUrl = composeCanvas.toDataURL('image/jpeg', 0.9);
  const safeLot = lotNumber.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${fileTimeStr}_${safeLot || 'LO'}.jpg`;

  downloadLink.href = dataUrl;
  downloadLink.download = filename;
  downloadLink.style.display = 'block';

  exportStatus.textContent = 'Đã ghép ảnh & lưu log. Bấm link bên dưới để tải ảnh về.';
  exportStatus.classList.add('status-ok');

  const dateOnly = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  addLogEntry({
    id: fileTimeStr,
    date: dateOnly,
    time: now.toLocaleTimeString('vi-VN'),
    dateTime: dateTimeStr,
    productName,
    lotNumber,
    grossWeight,
    tareWeight: tareWeight || '0',
    netWeight: netWeight || '0',
    filename
  });

  if (historyDateInput.value === dateOnly) {
    renderHistoryTable(filterLogsByDate(dateOnly));
  }
});

// ==========================
// LỊCH SỬ: FILTER + HIỂN THỊ
// ==========================
function filterLogsByDate(dateStr) {
  const logs = getLogs();
  if (!dateStr) return logs;
  return logs.filter(l => l.date === dateStr);
}

function renderHistoryTable(logs) {
  if (!logs || logs.length === 0) {
    historyContainer.className = 'history-empty';
    historyContainer.textContent = 'Không có dữ liệu lịch sử cho ngày này.';
    return;
  }

  historyContainer.className = '';
  let html = '<table class="history-table"><thead><tr>' +
    '<th>Giờ</th><th>Sản phẩm</th><th>Số lô</th><th>Kg tổng</th><th>Kg bì</th><th>Kg tinh</th><th>File ảnh</th><th></th>' +
    '</tr></thead><tbody>';

  logs.forEach(log => {
    const shortFile = (log.filename || '').substring(0, 16);
    html += `<tr>
      <td>${log.time || ''}</td>
      <td>${log.productName || ''}</td>
      <td>${log.lotNumber || ''}</td>
      <td>${log.grossWeight || ''}</td>
      <td>${log.tareWeight || ''}</td>
      <td>${log.netWeight || ''}</td>
      <td>${shortFile}</td>
      <td>
        <button class="btn-danger btn-small" data-id="${log.id}" data-action="deleteRow">🗑</button>
      </td>
    </tr>`;
  });

  html += '</tbody></table>';
  historyContainer.innerHTML = html;
}

btnViewHistory.addEventListener('click', () => {
  const dateStr = historyDateInput.value;
  const logs = filterLogsByDate(dateStr);
  renderHistoryTable(logs);
});

// Xoá 1 dòng lịch sử (event delegation)
historyContainer.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action="deleteRow"]');
  if (!btn) return;
  const id = btn.dataset.id;
  if (!id) return;
  if (!confirm('Bạn có chắc muốn xoá dòng lịch sử này?')) return;
  deleteLogById(id);
  const logs = filterLogsByDate(historyDateInput.value);
  renderHistoryTable(logs);
});

// Xoá toàn bộ lịch sử ngày đang chọn
btnClearDay.addEventListener('click', () => {
  const dateStr = historyDateInput.value;
  if (!dateStr) return;
  if (!confirm('Xoá toàn bộ lịch sử của ngày ' + dateStr + ' ?')) return;
  clearLogsByDate(dateStr);
  renderHistoryTable([]);
});

// Lần đầu mở, hiển thị lịch sử hôm nay (nếu có)
(function initHistoryFirstLoad() {
  const logs = filterLogsByDate(historyDateInput.value);
  if (logs.length > 0) {
    renderHistoryTable(logs);
  }
})();

// ==========================
// XUẤT PDF LỊCH SỬ (CÓ CỘT FILE ẢNH)
// ==========================
btnExportPDF.addEventListener('click', () => {
  const dateStr = historyDateInput.value;
  const logs = filterLogsByDate(dateStr);

  exportStatus.textContent = '';
  exportStatus.className = 'status-bar';

  if (!logs || logs.length === 0) {
    exportStatus.textContent = 'Không có dữ liệu lịch sử để xuất PDF.';
    exportStatus.classList.add('status-error');
    return;
  }

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const title = 'LỊCH SỬ CÂN CUỘN ĐỒNG';
    const dateText = dateStr ? `Ngày: ${dateStr}` : 'Tất cả ngày';

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(title, 105, 15, { align: 'center' });

    doc.setFontSize(11);
    doc.setFont('Helvetica', 'normal');
    doc.text(dateText, 14, 25);

    let y = 33;
    doc.setFontSize(9);
    doc.setFont('Helvetica', 'bold');
    doc.text('Giờ', 10, y);
    doc.text('Sản phẩm', 25, y);
    doc.text('Số lô', 75, y);
    doc.text('Tổng', 105, y);
    doc.text('Bì', 125, y);
    doc.text('Tinh', 145, y);
    doc.text('File ảnh', 170, y);

    doc.setFont('Helvetica', 'normal');
    y += 4;

    logs.forEach(log => {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      const fileName = (log.filename || '').substring(0, 20);

      doc.text(log.time || '', 10, y);
      doc.text((log.productName || '').substring(0, 25), 25, y);
      doc.text((log.lotNumber || '').substring(0, 15), 75, y);
      doc.text(log.grossWeight || '', 105, y, { align: 'right' });
      doc.text(log.tareWeight || '', 125, y, { align: 'right' });
      doc.text(log.netWeight || '', 145, y, { align: 'right' });
      doc.text(fileName, 170, y);

      y += 5;
    });

    const pdfName = dateStr ? `lich_su_can_${dateStr.replace(/-/g,'')}.pdf` : 'lich_su_can.pdf';
    doc.save(pdfName);

    exportStatus.textContent = 'Đã xuất PDF lịch sử (có cột tên file ảnh).';
    exportStatus.classList.add('status-ok');
  } catch (err) {
    console.error('PDF error:', err);
    exportStatus.textContent = 'Lỗi khi xuất PDF.';
    exportStatus.classList.add('status-error');
  }
});
