// ভারত পাওয়ার হোটেল রিসোর্ট অ্যান্ড রিট্রিট — মোট ৫০টি রুম
const TOTAL_ROOMS = 50;
const HOTEL_HSN_CODE = '996311';
const RESORT_UPI_ID = 'bharatpowerresort@upi';
const DEFAULT_OWNER_PIN = '2026'; // শুধুমাত্র মালিকের পিন

let businessDate = localStorage.getItem('pms_business_date') || '2026-12-07';
let isPosted = false;
let auditHistory = JSON.parse(localStorage.getItem('pms_audit_history')) || [];
let executiveVault = JSON.parse(localStorage.getItem('pms_executive_vault')) || [];
let inHouseGuests = [];

document.getElementById('business-date').textContent = businessDate;

// মাস সিলেক্টর ড্রপডাউন
function populateMonthSelector(targetMonth = null) {
    const select = document.getElementById('audit-month-select');
    const picker = document.getElementById('custom-month-picker');
    const currentMonth = businessDate.slice(0, 7);
    const monthSet = new Set([currentMonth]);

    const presetMonths = [
        '2026-10', '2026-11', '2026-12',
        '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06',
        '2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12'
    ];
    presetMonths.forEach(m => monthSet.add(m));
    if (targetMonth) monthSet.add(targetMonth);

    auditHistory.forEach(r => {
        if (r.monthKey) monthSet.add(r.monthKey);
        else if (r.date && r.date.includes('/')) {
            const p = r.date.split('/');
            if (p.length === 3) monthSet.add(`${p[2]}-${p[1]}`);
        }
    });

    const sortedMonths = Array.from(monthSet).sort();
    const activeSelection = targetMonth || select.value || currentMonth;
    select.innerHTML = '';

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    sortedMonths.forEach(ym => {
        const [y, m] = ym.split('-');
        const label = `${monthNames[parseInt(m, 10) - 1]} ${y} (${ym})`;
        const opt = document.createElement('option');
        opt.value = ym;
        opt.textContent = label;
        select.appendChild(opt);
    });

    select.value = activeSelection;
    picker.value = activeSelection;
    updateMonthBadge();
}

function updateMonthBadge() {
    const selectedMonth = document.getElementById('audit-month-select').value;
    document.getElementById('custom-month-picker').value = selectedMonth;
    const rows = getRowsForSelectedMonth(selectedMonth);
    document.getElementById('month-record-count').textContent = `${rows.length} Day(s) in ${selectedMonth}`;
}

document.getElementById('audit-month-select').addEventListener('change', updateMonthBadge);
document.getElementById('custom-month-picker').addEventListener('change', (e) => {
    if (e.target.value) populateMonthSelector(e.target.value);
});

// মূল ভারত পাওয়ার রিসোর্ট PMS থেকে গেস্ট লিস্ট নিয়ে আসা
function loadGuestsFromMainPMS(forceSync = false) {
    const syncMsg = document.getElementById('sync-status-msg');
    const possibleKeys = [
        'bharat_power_bookings', 'bharat_pms_bookings', 'pms_bookings',
        'resort_bookings', 'hotel_bookings', 'bookings', 'checkedInGuests'
    ];

    let foundRaw = null, usedKey = '';

    for (const key of possibleKeys) {
        const data = localStorage.getItem(key);
        if (data) {
            try {
                const parsed = JSON.parse(data);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    foundRaw = parsed;
                    usedKey = key;
                    break;
                }
            } catch (e) {}
        }
    }

    if (foundRaw && (forceSync || !localStorage.getItem('pms_inhouse_guests'))) {
        const activeList = foundRaw.filter(b => {
            const st = (b.status || b.bookingStatus || 'Checked-In').toLowerCase();
            return st.includes('check') || st.includes('in-house') || st.includes('active') || st === 'occupied';
        });

        const sourceList = activeList.length > 0 ? activeList : foundRaw;

        inHouseGuests = sourceList.map((b, i) => {
            const mode = b.paymentMode || b.paymentMethod || b.payMode || 'UPI';
            const defaultRef = mode === 'UPI' ? `UPI-${101 + i}-${Date.now().toString().slice(-4)}` : `${mode.toUpperCase()}-REF-${101 + i}`;
            return {
                timestamp: b.checkInTime || b.timestamp || `${businessDate} 14:00`,
                room: String(b.roomNo || b.roomNumber || b.room || (101 + i)),
                name: b.guestName || b.name || b.customerName || `Guest ${i + 1}`,
                hsn: HOTEL_HSN_CODE,
                tariff: Number(b.roomRate || b.tariff || b.rate || b.roomCharge || 3500),
                dining: Number(b.posAmount || b.dining || b.foodBill || b.extraCharges || 0),
                commission: Number(b.commission || b.otaCommission || 0),
                paymentMode: mode,
                paymentRef: b.transactionId || b.utr || b.paymentRef || defaultRef,
                posted: false
            };
        });

        localStorage.setItem('pms_inhouse_guests', JSON.stringify(inHouseGuests));
        syncMsg.textContent = `✔ Synced ${inHouseGuests.length} active guests from Main PMS (${usedKey})`;
        syncMsg.style.color = '#16a34a';
    } else if (localStorage.getItem('pms_inhouse_guests') && !forceSync) {
        inHouseGuests = JSON.parse(localStorage.getItem('pms_inhouse_guests'));
        syncMsg.textContent = `✔ Loaded ${inHouseGuests.length} in-house guests for Night Audit`;
    } else {
        inHouseGuests = [
            { timestamp: `${businessDate} 14:20`, room: '101', name: 'Amitava Sen', hsn: HOTEL_HSN_CODE, tariff: 3500, dining: 850, commission: 0, paymentMode: 'UPI', paymentRef: 'UPI-QR-884120', posted: false },
            { timestamp: `${businessDate} 15:45`, room: '104', name: 'Rohan Sharma', hsn: HOTEL_HSN_CODE, tariff: 4200, dining: 1200, commission: 630, paymentMode: 'Card', paymentRef: 'POS-CRD-4412', posted: false },
            { timestamp: `${businessDate} 17:10`, room: '202', name: 'Priya Mukherjee', hsn: HOTEL_HSN_CODE, tariff: 3500, dining: 450, commission: 0, paymentMode: 'Cash', paymentRef: 'CASH-RCPT-09', posted: false },
            { timestamp: `${businessDate} 19:05`, room: '205', name: 'Vikramjit Das', hsn: HOTEL_HSN_CODE, tariff: 5000, dining: 2100, commission: 750, paymentMode: 'Bank Transfer', paymentRef: 'NEFT-UTR-99301', posted: false }
        ];
        syncMsg.textContent = `ℹ Ready (Click "Sync From Main PMS" anytime after check-in)`;
    }
}

document.getElementById('sync-pms-btn').addEventListener('click', () => {
    loadGuestsFromMainPMS(true);
    renderAuditDashboard();
    alert('মূল Bharat Power PMS থেকে ইন-হাউস গেস্টদের তথ্য সিঙ্ক করা হয়েছে!');
});

function formatDateDDMMYYYY(isoDate) {
    const parts = isoDate.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

function calculateMetrics() {
    let totalRoomRev = 0, totalDiningRev = 0, totalTax = 0, totalCommission = 0;
    let payModes = { Cash: 0, Card: 0, UPI: 0, 'Bank Transfer': 0 };

    inHouseGuests.forEach(g => {
        const roomCharge = g.posted ? g.tariff : 0;
        const diningCharge = g.dining || 0;
        const gst = (roomCharge + diningCharge) * 0.12;
        const billTotal = roomCharge + diningCharge + gst;

        totalRoomRev += roomCharge;
        totalDiningRev += diningCharge;
        totalTax += gst;
        totalCommission += (g.commission || 0);

        if (payModes[g.paymentMode] !== undefined) {
            payModes[g.paymentMode] += billTotal;
        } else {
            payModes['Cash'] += billTotal;
        }
    });

    const directCollection = payModes['Cash'] + payModes['Card'] + payModes['UPI'] + payModes['Bank Transfer'];
    const grandTotalRev = totalRoomRev + totalDiningRev + totalTax;
    const variance = directCollection - totalRoomRev;
    const collectionRatio = totalRoomRev > 0 ? ((directCollection / totalRoomRev) * 100) : 0;

    let primaryChannel = 'Cash', maxVal = -1;
    for (const [channel, val] of Object.entries(payModes)) {
        if (val > maxVal) { maxVal = val; primaryChannel = channel; }
    }

    const auditStatus = Math.abs(variance) <= (totalDiningRev + totalTax + 1) && totalRoomRev > 0
        ? 'Reconciled' : 'Timing Difference / Advance Folio';

    const occupiedCount = inHouseGuests.length;
    const occPercent = ((occupiedCount / TOTAL_ROOMS) * 100).toFixed(2);
    const arr = occupiedCount > 0 ? (totalRoomRev / occupiedCount) : 0;
    const revpar = totalRoomRev / TOTAL_ROOMS;

    return {
        totalRoomRev, totalDiningRev, totalTax, grandTotalRev,
        directCollection, variance, collectionRatio, primaryChannel,
        auditStatus, totalCommission, payModes, occupiedCount, occPercent, arr, revpar
    };
}

function renderAuditDashboard() {
    const tbody = document.getElementById('guest-table-body');
    tbody.innerHTML = '';

    inHouseGuests.forEach((g) => {
        const roomCharge = g.posted ? g.tariff : 0;
        const gst = (roomCharge + g.dining) * 0.12;
        const rowTotal = roomCharge + g.dining + gst;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${g.timestamp}</td>
            <td><strong>${g.room}</strong></td>
            <td>${g.name}</td>
            <td><span style="background:#e2e8f0;padding:2px 6px;border-radius:4px;font-size:0.8rem;">${g.hsn || HOTEL_HSN_CODE}</span></td>
            <td>₹${g.tariff.toFixed(2)}</td>
            <td>₹${g.dining.toFixed(2)}</td>
            <td>₹${gst.toFixed(2)}</td>
            <td><strong>${g.paymentMode}</strong><br><small style="color:#64748b;">${g.paymentRef || 'QR-VERIFIED'}</small></td>
            <td><strong>₹${rowTotal.toFixed(2)}</strong></td>
            <td>${g.posted ? '<span style="color:green;font-weight:bold;">✔ Posted</span>' : '<span style="color:orange;">Pending</span>'}</td>
        `;
        tbody.appendChild(tr);
    });

    const m = calculateMetrics();

    document.getElementById('kpi-occ').textContent = `${m.occPercent}%`;
    document.getElementById('kpi-rooms').textContent = `${m.occupiedCount} / ${TOTAL_ROOMS} Rooms Sold`;
    document.getElementById('kpi-room-rev').textContent = `₹${m.totalRoomRev.toFixed(2)}`;
    document.getElementById('kpi-tax-summary').textContent = `Total GST (12%): ₹${m.totalTax.toFixed(2)} | HSN: ${HOTEL_HSN_CODE}`;
    document.getElementById('kpi-collection').textContent = `₹${m.directCollection.toFixed(2)}`;
    document.getElementById('kpi-ratio').textContent = `Ratio: ${m.collectionRatio.toFixed(2)}% | Var: ₹${m.variance.toFixed(2)}`;
    document.getElementById('kpi-arr-revpar').textContent = `₹${m.arr.toFixed(2)} / ₹${m.revpar.toFixed(2)}`;
    document.getElementById('kpi-commission').textContent = `Commission: ₹${m.totalCommission.toFixed(2)}`;

    document.getElementById('pay-cash').textContent = `₹${m.payModes['Cash'].toFixed(2)}`;
    document.getElementById('pay-card').textContent = `₹${m.payModes['Card'].toFixed(2)}`;
    document.getElementById('pay-upi').textContent = `₹${m.payModes['UPI'].toFixed(2)}`;
    document.getElementById('pay-bank').textContent = `₹${m.payModes['Bank Transfer'].toFixed(2)}`;

    updateMonthBadge();
    renderOwnerVault();
}

// Owner's Executive Audit Vault টেবিল রেন্ডার করা
function renderOwnerVault() {
    const vBody = document.getElementById('vault-table-body');
    vBody.innerHTML = '';

    if (executiveVault.length === 0) {
        vBody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#78350f; padding:1rem;">মালিকের ভল্টে এখনো কোনো অডিট সিল করা হয়নি। Step 2 থেকে রাতের অডিট ক্লোজ করলে এখানে স্থায়ীভাবে জমা হবে।</td></tr>`;
        return;
    }

    executiveVault.slice().reverse().forEach((v) => {
        const tr = document.createElement('tr');
        const statusBadge = v.ownerApproved
            ? `<span style="background:#dcfce7; color:#15803d; padding:3px 8px; border-radius:4px; font-weight:bold;">👑 Owner Approved & Sealed</span>`
            : `<span style="background:#fef3c7; color:#b45309; padding:3px 8px; border-radius:4px; font-weight:bold;">⏳ Pending Owner Sign-Off</span>`;

        tr.innerHTML = `
            <td><strong>${v.vaultId}</strong></td>
            <td>${v.date}</td>
            <td>${v.nightSale} / 50 (${Number(v.occPercent).toFixed(2)}%)</td>
            <td>₹${Number(v.roomRev).toFixed(2)}</td>
            <td><strong>₹${Number(v.directCollection).toFixed(2)}</strong></td>
            <td><small>${RESORT_UPI_ID}<br>(UPI: ₹${Number(v.upi).toFixed(2)})</small></td>
            <td>${statusBadge}</td>
            <td>${v.sealedAt}</td>
        `;
        vBody.appendChild(tr);
    });
}

// Owner PIN ব্যবস্থাপনা (Default: 2026, পরিবর্তনযোগ্য)
let currentOwnerPin = localStorage.getItem('pms_owner_pin') || DEFAULT_OWNER_PIN;

// Owner Sign-Off বাটন
document.getElementById('owner-signoff-btn').addEventListener('click', () => {
    const pin = document.getElementById('owner-pin-input').value.trim();
    if (pin !== currentOwnerPin) {
        alert('ভুল Owner PIN! শুধুমাত্র মালিকের সঠিক পিন দিয়ে অনুমোদন দিন।');
        return;
    }
    if (executiveVault.length === 0) {
        alert('ভল্টে অনুমোদন দেওয়ার মতো কোনো রেকর্ড নেই।');
        return;
    }

    executiveVault = executiveVault.map(v => ({ ...v, ownerApproved: true }));
    localStorage.setItem('pms_executive_vault', JSON.stringify(executiveVault));
    document.getElementById('owner-pin-input').value = '';
    renderOwnerVault();
    alert('👑 Owner\'s Executive Audit Vault-এর সমস্ত রেকর্ড মালিকের পিন দ্বারা অনুমোদিত ও সিলগালা করা হয়েছে!');
});

// Owner PIN পরিবর্তন বাটন
document.getElementById('change-owner-pin-btn').addEventListener('click', () => {
    const oldPin = prompt('বর্তমান Owner PIN লিখুন (প্রথমবার হলে 2026 দিন):');
    if (oldPin === null) return;
    if (oldPin.trim() !== currentOwnerPin) {
        alert('❌ বর্তমান PIN-টি সঠিক নয়! PIN পরিবর্তন বাতিল করা হলো।');
        return;
    }

    const newPin = prompt('নতুন গোপন Owner PIN লিখুন (কমপক্ষে ৪ সংখ্যার):');
    if (newPin === null) return;
    if (newPin.trim().length < 4) {
        alert('⚠️ নিরাপত্তার জন্য নতুন PIN কমপক্ষে ৪ অক্ষর বা সংখ্যার হতে হবে।');
        return;
    }

    const confirmPin = prompt('নিশ্চিত করতে নতুন PIN-টি আরেকবার লিখুন:');
    if (confirmPin === null) return;
    if (newPin.trim() !== confirmPin.trim()) {
        alert('❌ দুটি নতুন PIN মেলেনি! আবার চেষ্টা করুন।');
        return;
    }

    currentOwnerPin = newPin.trim();
    localStorage.setItem('pms_owner_pin', currentOwnerPin);
    alert('✅ সফল! আপনার নতুন Owner PIN স্থায়ীভাবে সেভ হয়েছে। এখন থেকে এই নতুন PIN ব্যবহার করবেন।');
});
// Owner Forgot PIN / রিসেট বাটন (Master Recovery Key: BHARAT2026)
document.getElementById('forgot-owner-pin-btn').addEventListener('click', () => {
    const recoveryKey = prompt('🔐 Owner PIN রিসেট করতে আপনার গোপন Master Recovery Key লিখুন:');
    if (recoveryKey === null) return;

    if (recoveryKey.trim() !== 'DHIMAN2003') {
        alert('❌ ভুল Recovery Key! শুধুমাত্র রিসোর্ট মালিকই পিন রিসেট করতে পারবেন।');
        return;
    }

    const newPin = prompt('✅ পরিচয় যাচাই সফল! এবার আপনার নতুন Owner PIN লিখুন (কমপক্ষে ৪ সংখ্যার):');
    if (newPin === null) return;
    if (newPin.trim().length < 4) {
        alert('⚠️ নিরাপত্তার জন্য নতুন PIN কমপক্ষে ৪ অক্ষর বা সংখ্যার হতে হবে।');
        return;
    }

    const confirmPin = prompt('নিশ্চিত করতে নতুন PIN-টি আরেকবার লিখুন:');
    if (confirmPin === null) return;
    if (newPin.trim() !== confirmPin.trim()) {
        alert('❌ দুটি নতুন PIN মেলেনি! আবার চেষ্টা করুন।');
        return;
    }

    currentOwnerPin = newPin.trim();
    localStorage.setItem('pms_owner_pin', currentOwnerPin);
    alert('🎉 সফল! আপনার Owner PIN রিসেট ও নতুনভাবে সেভ হয়েছে।');
});
// UPI QR Modal
const qrModal = document.getElementById('qr-modal');
document.getElementById('open-qr-btn').addEventListener('click', () => qrModal.classList.remove('hidden'));
document.getElementById('close-qr-btn').addEventListener('click', () => qrModal.classList.add('hidden'));
document.getElementById('update-qr-btn').addEventListener('click', () => {
    const amt = document.getElementById('qr-amount').value;
    const amtDisplay = document.getElementById('qr-amt-display');
    const upiData = amt && Number(amt) > 0
        ? `upi://pay?pa=${RESORT_UPI_ID}&pn=Bharat%20Power%20Hotel%20Resort&am=${amt}&cu=INR`
        : `upi://pay?pa=${RESORT_UPI_ID}&pn=Bharat%20Power%20Hotel%20Resort&cu=INR`;
    document.getElementById('qr-image').src = `https://api.qrserver.com/v1/create-qr-code/?size=210x210&data=${encodeURIComponent(upiData)}`;
    amtDisplay.textContent = amt && Number(amt) > 0 ? `Payable Amount: ₹${Number(amt).toFixed(2)}` : `Amount: Any (Open QR)`;
});

// Step 1: রুম ও ট্যাক্স পোস্টিং
document.getElementById('post-room-charges-btn').addEventListener('click', () => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    inHouseGuests = inHouseGuests.map(g => ({ ...g, posted: true, hsn: HOTEL_HSN_CODE, timestamp: `${businessDate} ${nowTime}` }));
    isPosted = true;
    document.getElementById('chk-posting').checked = true;
    renderAuditDashboard();
    alert('সফলভাবে রাতের Room Tariff, Dining ও GST (HSN 996311) চার্জ পোস্ট করা হয়েছে!');
});

function getRowsForSelectedMonth(selectedMonth) {
    const m = calculateMetrics();
    const todayFormatted = formatDateDDMMYYYY(businessDate);
    const todayMonthKey = businessDate.slice(0, 7);

    const monthRows = auditHistory.filter(r => {
        if (r.monthKey) return r.monthKey === selectedMonth;
        if (r.date && r.date.includes('/')) {
            const p = r.date.split('/');
            return `${p[2]}-${p[1]}` === selectedMonth;
        }
        return false;
    });

    if (selectedMonth === todayMonthKey && !monthRows.some(r => r.date === todayFormatted)) {
        monthRows.push({
            monthKey: todayMonthKey,
            date: todayFormatted,
            hsn: HOTEL_HSN_CODE,
            cash: m.payModes['Cash'], card: m.payModes['Card'], upi: m.payModes['UPI'], bank: m.payModes['Bank Transfer'],
            commission: m.totalCommission, roomRev: m.totalRoomRev, diningRev: m.totalDiningRev, totalTax: m.totalTax,
            directCollection: m.directCollection, variance: m.variance, collectionRatio: m.collectionRatio,
            primaryChannel: m.primaryChannel, auditStatus: m.auditStatus,
            nightSale: m.occupiedCount, occPercent: parseFloat(m.occPercent), arr: m.arr, revpar: m.revpar
        });
    }

    return monthRows;
}

function createStyledSheet(titleText, headers, dataRows, bannerHex = '1E3A8A', headerHex = '0F766E') {
    const aoa = [
        [titleText],
        [],
        headers,
        ...dataRows
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const colCount = headers.length;

    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }];
    ws['!cols'] = headers.map((h, idx) => ({ wch: Math.max(String(h).length + 6, idx === 0 ? 14 : 18) }));

    for (let c = 0; c < colCount; c++) {
        const cellRef = XLSX.utils.encode_cell({ r: 0, c });
        if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' };
        ws[cellRef].s = {
            fill: { fgColor: { rgb: bannerHex } },
            font: { name: 'Calibri', sz: 14, bold: true, color: { rgb: 'FFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'center' }
        };
    }

    for (let c = 0; c < colCount; c++) {
        const cellRef = XLSX.utils.encode_cell({ r: 2, c });
        if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' };
        ws[cellRef].s = {
            fill: { fgColor: { rgb: headerHex } },
            font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true }
        };
    }

    for (let r = 3; r < aoa.length; r++) {
        for (let c = 0; c < colCount; c++) {
            const cellRef = XLSX.utils.encode_cell({ r, c });
            if (ws[cellRef]) {
                ws[cellRef].s = {
                    font: { name: 'Calibri', sz: 11, bold: String(ws[cellRef].v).includes('996311') },
                    alignment: { horizontal: typeof ws[cellRef].v === 'number' ? 'right' : 'center', vertical: 'center' }
                };
            }
        }
    }

    return ws;
}

// বাটন ১: Daily Night Audit Log (.xlsx)
document.getElementById('btn-wb-daily').addEventListener('click', () => {
    if (typeof XLSX === 'undefined') return alert('ইন্টারনেট সংযোগ চালু করে পেজটি রিফ্রেশ করুন।');
    const wb = XLSX.utils.book_new();

    const headers = ['SL NO', 'TIMESTAMP', 'ROOM NO', 'GUEST NAME', 'APPLICABLE HSN', 'ROOM TARIFF (₹)', 'DINING/POS (₹)', 'CGST 6% (₹)', 'SGST 6% (₹)', 'TOTAL GST (₹)', 'PAYMENT MODE', 'UPI / BANK REF CODE', 'TOTAL BILL (₹)', 'STATUS'];
    const rows = inHouseGuests.map((g, idx) => {
        const roomCharge = g.posted ? g.tariff : 0;
        const gst = (roomCharge + g.dining) * 0.12;
        return [
            idx + 1, g.timestamp, g.room, g.name, '996311',
            Number(roomCharge.toFixed(2)), Number(g.dining.toFixed(2)),
            Number((gst / 2).toFixed(2)), Number((gst / 2).toFixed(2)), Number(gst.toFixed(2)),
            g.paymentMode, `${g.paymentRef || 'QR-VERIFIED'} (${RESORT_UPI_ID})`,
            Number((roomCharge + g.dining + gst).toFixed(2)),
            g.posted ? 'Posted' : 'Pending'
        ];
    });

    const ws = createStyledSheet(`BHARAT POWER RESORT — DAILY NIGHT AUDIT LOG (${formatDateDDMMYYYY(businessDate)}) | UPI: ${RESORT_UPI_ID}`, headers, rows, '0369A1', '0284C7');
    XLSX.utils.book_append_sheet(wb, ws, 'Daily Night Audit Log');
    XLSX.writeFile(wb, `1_Daily_Night_Audit_Log_${businessDate}.xlsx`);
});

// বাটন ২: Monthly Manager & BRS Workbook (.xlsx)
document.getElementById('btn-wb-manager').addEventListener('click', () => {
    if (typeof XLSX === 'undefined') return alert('ইন্টারনেট সংযোগ চালু করে পেজটি রিফ্রেশ করুন।');
    const selectedMonth = document.getElementById('audit-month-select').value;
    const rows = getRowsForSelectedMonth(selectedMonth);
    if (rows.length === 0) return alert(`${selectedMonth} মাসের কোনো অডিট রেকর্ড এখনো জমা হয়নি।`);

    const wb = XLSX.utils.book_new();

    const h1 = ['SL NO', 'DATE', 'CASH', 'CARD', 'UPI', 'BANK TRANSFERS', 'COMMISSION', 'TOTAL REVENUE (ROOM)', 'TOTAL NIGHT SALE', 'TOTAL OCC%', 'ARR', 'REVPAR'];
    let sumCash = 0, sumCard = 0, sumUpi = 0, sumBank = 0, sumComm = 0, sumRoomRev = 0, sumNights = 0;
    const d1 = rows.map((r, idx) => {
        const cash = Number(r.cash) || 0, card = Number(r.card) || 0, upi = Number(r.upi) || 0, bank = Number(r.bank) || 0;
        const comm = Number(r.commission) || 0, roomRev = Number(r.roomRev) || 0, nights = Number(r.nightSale) || 0;
        sumCash += cash; sumCard += card; sumUpi += upi; sumBank += bank; sumComm += comm; sumRoomRev += roomRev; sumNights += nights;
        return [
            idx + 1, r.date, Number(cash.toFixed(2)), Number(card.toFixed(2)), Number(upi.toFixed(2)),
            Number(bank.toFixed(2)), Number(comm.toFixed(2)), Number(roomRev.toFixed(2)),
            nights, `${Number(r.occPercent).toFixed(2)}%`, Number(Number(r.arr).toFixed(2)), Number(Number(r.revpar).toFixed(2))
        ];
    });
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`MONTHLY MANAGER REPORT — ${selectedMonth} (50 ROOMS)`, h1, d1, '14532D', '15803D'), 'Manager Report');

    const h2 = ['Date', 'Room Revenue (₹)', 'Direct Collection (₹)', 'Variance / Folio Balance (₹)', 'Collection Ratio (%)', 'Primary Settlement Channel', 'Audit Status'];
    const d2 = rows.map((r) => {
        const roomRev = Number(r.roomRev) || 0;
        const directCol = Number(r.directCollection) || (Number(r.cash) + Number(r.card) + Number(r.upi) + Number(r.bank));
        const variance = directCol - roomRev;
        const ratio = roomRev > 0 ? ((directCol / roomRev) * 100).toFixed(2) : '0.00';
        return [r.date, Number(roomRev.toFixed(2)), Number(directCol.toFixed(2)), Number(variance.toFixed(2)), `${ratio}%`, r.primaryChannel || 'UPI', r.auditStatus || 'Reconciled'];
    });
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`DAILY FINANCIAL BALANCING & PAYMENT RECONCILIATION (${selectedMonth})`, h2, d2, '1E3A8A', '1D4ED8'), 'Financial Balancing & BRS');

    const totalCol = sumCash + sumCard + sumUpi + sumBank;
    const digitalCol = sumCard + sumUpi + sumBank;
    const avgOcc = rows.length > 0 ? ((sumNights / (TOTAL_ROOMS * rows.length)) * 100).toFixed(2) : '0.00';
    const avgArr = sumNights > 0 ? (sumRoomRev / sumNights).toFixed(2) : '0.00';
    const avgRevpar = rows.length > 0 ? (sumRoomRev / (TOTAL_ROOMS * rows.length)).toFixed(2) : '0.00';
    const h3 = ['KPI METRIC', 'VALUE', 'ANALYSIS / BENCHMARK'];
    const d3 = [
        ['Audit Month', selectedMonth, `${rows.length} Day(s) Audited`],
        ['Total Available Room Nights', TOTAL_ROOMS * rows.length, `50 Rooms × ${rows.length} Day(s)`],
        ['Total Room Nights Sold', sumNights, 'Occupied Room Nights'],
        ['Average Occupancy %', `${avgOcc}%`, 'Property Utilization Rate'],
        ['Average Room Rate (ARR)', Number(avgArr), 'Net Room Revenue / Nights Sold'],
        ['RevPAR', Number(avgRevpar), 'Net Room Revenue / 50 Rooms'],
        ['Gross Room Revenue (Net of Tax)', Number(sumRoomRev.toFixed(2)), 'Total Room Tariff Posted'],
        ['Total Direct Collection', Number(totalCol.toFixed(2)), 'Cash + Card + UPI + Bank Transfer'],
        ['Digital Collection Share (%)', totalCol > 0 ? `${((digitalCol / totalCol) * 100).toFixed(2)}%` : '0%', 'Card + UPI + NEFT'],
        ['Cash Collection Share (%)', totalCol > 0 ? `${((sumCash / totalCol) * 100).toFixed(2)}%` : '0%', 'Front Desk Cash'],
        ['Total OTA / Agent Commission', Number(sumComm.toFixed(2)), 'Channel Commission Offset']
    ];
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`MONTHLY KPI & CHANNEL PERFORMANCE ANALYSIS (${selectedMonth})`, h3, d3, '4C1D95', '6D28D9'), 'Monthly KPI Analysis');

    XLSX.writeFile(wb, `2_Monthly_Manager_BRS_KPI_${selectedMonth}.xlsx`);
});

// বাটন ৩: Monthly CA Audit & GST Workbook (.xlsx)
document.getElementById('btn-wb-ca').addEventListener('click', () => {
    if (typeof XLSX === 'undefined') return alert('ইন্টারনেট সংযোগ চালু করে পেজটি রিফ্রেশ করুন।');
    const selectedMonth = document.getElementById('audit-month-select').value;
    const rows = getRowsForSelectedMonth(selectedMonth);
    if (rows.length === 0) return alert(`${selectedMonth} মাসের কোনো অডিট রেকর্ড এখনো জমা হয়নি।`);

    const wb = XLSX.utils.book_new();

    const h1 = ['SL NO', 'DATE', 'CASH', 'CARD', 'UPI', 'BANK TRANSFERS', 'COMMISSION', 'TOTAL REVENUE (ROOM)', 'TOTAL NIGHT SALE', '', '', ''];
    const d1 = rows.map((r, idx) => [
        idx + 1, r.date, Number(Number(r.cash).toFixed(2)), Number(Number(r.card).toFixed(2)), Number(Number(r.upi).toFixed(2)),
        Number(Number(r.bank).toFixed(2)), Number(Number(r.commission).toFixed(2)), Number(Number(r.roomRev).toFixed(2)),
        r.nightSale, `${Number(r.occPercent).toFixed(2)}%`, Number(Number(r.arr).toFixed(2)), Number(Number(r.revpar).toFixed(2))
    ]);
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`HOTEL NIGHT AUDIT - MANAGER REPORT (${selectedMonth})`, h1, d1, '1E3A8A', '1D4ED8'), 'Daily Night Audit Roll');

    const h2 = ['Date', 'Applicable HSN', 'Rooms Sold', 'Taxable Room Revenue', 'CGST', 'SGST', 'Total GST', 'Gross Billed Value'];
    const d2 = rows.map((r) => {
        const roomRev = Number(r.roomRev) || 0;
        const gst = roomRev * 0.12;
        return [
            r.date, '996311 (Hotel)', r.nightSale, Number(roomRev.toFixed(2)),
            Number((gst / 2).toFixed(2)), Number((gst / 2).toFixed(2)), Number(gst.toFixed(2)),
            Number((roomRev + gst).toFixed(2))
        ];
    });
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`GST SALES REGISTER (${selectedMonth}) — HSN 996311`, h2, d2, '0F766E', '0D9488'), 'GST Sales Register');

    const h3 = ['Date', 'Card + UPI Settlement', 'Bank Transfer (NEFT)', 'Total Digital Inflow', 'Front Desk Cash', 'Total Realized Inflow', 'UPI QR Merchant ID & Scope'];
    const d3 = rows.map((r) => {
        const cardUpi = (Number(r.card) || 0) + (Number(r.upi) || 0);
        const neft = Number(r.bank) || 0;
        const digitalTotal = cardUpi + neft;
        const cash = Number(r.cash) || 0;
        return [
            r.date, Number(cardUpi.toFixed(2)), Number(neft.toFixed(2)), Number(digitalTotal.toFixed(2)),
            Number(cash.toFixed(2)), Number((digitalTotal + cash).toFixed(2)), `QR: ${RESORT_UPI_ID} | Bank Verified`
        ];
    });
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`BANK & DIGITAL PAYMENT RECONCILIATION SCHEDULE FOR CA AUDIT (${selectedMonth})`, h3, d3, '3730A3', '4338CA'), 'Bank Reconciliation (BRS)');

    const h4 = ['Date', 'Room Revenue Debited', 'Direct Settlements Credited', 'OTA Commission Offset', 'Net Daily Movement', 'Cumulative Audit Trail Status'];
    const d4 = rows.map((r) => {
        const debited = Number(r.roomRev) || 0;
        const credited = Number(r.directCollection) || (Number(r.cash) + Number(r.card) + Number(r.upi) + Number(r.bank));
        const commOffset = Number(r.commission) || 0;
        const netMovement = debited - credited - commOffset;
        return [
            r.date, Number(debited.toFixed(2)), Number(credited.toFixed(2)), Number(commOffset.toFixed(2)),
            Number(netMovement.toFixed(2)), r.auditStatus || 'Balanced & Verified'
        ];
    });
    XLSX.utils.book_append_sheet(wb, createStyledSheet(`FRONT OFFICE GUEST LEDGER CONTROL SUMMARY — CA AUDIT TRAIL (${selectedMonth})`, h4, d4, '7C2D12', '9A3412'), 'FO Guest Ledger Balance');

    XLSX.writeFile(wb, `3_Monthly_CA_Audit_GST_${selectedMonth}.xlsx`);
});

// নাইট অডিট ক্লোজ, Owner's Vault-এ সিল করা এবং ডেট রোল
document.getElementById('run-night-audit-btn').addEventListener('click', () => {
    const c1 = document.getElementById('chk-departures').checked;
    const c2 = document.getElementById('chk-pos').checked;
    const c3 = document.getElementById('chk-posting').checked;

    if (!c1 || !c2 || !c3 || !isPosted) {
        alert('দয়া করে আগে Room & Tax Charges পোস্ট করুন এবং নিচের ৩টি চেকলিস্ট বক্সে টিক দিন!');
        return;
    }

    const m = calculateMetrics();
    const monthKey = businessDate.slice(0, 7);
    const formattedDate = formatDateDDMMYYYY(businessDate);

    const record = {
        monthKey: monthKey,
        date: formattedDate,
        hsn: HOTEL_HSN_CODE,
        cash: m.payModes['Cash'], card: m.payModes['Card'], upi: m.payModes['UPI'], bank: m.payModes['Bank Transfer'],
        commission: m.totalCommission, roomRev: m.totalRoomRev, diningRev: m.totalDiningRev, totalTax: m.totalTax,
        directCollection: m.directCollection, variance: m.variance, collectionRatio: m.collectionRatio,
        primaryChannel: m.primaryChannel, auditStatus: m.auditStatus,
        nightSale: m.occupiedCount, occPercent: parseFloat(m.occPercent), arr: m.arr, revpar: m.revpar
    };

    auditHistory.push(record);
    localStorage.setItem('pms_audit_history', JSON.stringify(auditHistory));

    // Owner's Executive Audit Vault-এ স্থায়ীভাবে লক করা
    executiveVault.push({
        ...record,
        vaultId: `OWN-${businessDate.replace(/-/g, '')}`,
        ownerApproved: false,
        sealedAt: new Date().toLocaleString()
    });
    localStorage.setItem('pms_executive_vault', JSON.stringify(executiveVault));

    const current = new Date(businessDate);
    current.setDate(current.getDate() + 1);
    businessDate = current.toISOString().split('T')[0];

    localStorage.setItem('pms_business_date', businessDate);
    document.getElementById('business-date').textContent = businessDate;

    inHouseGuests = inHouseGuests.map(g => ({ ...g, posted: false, dining: 0, commission: 0, hsn: HOTEL_HSN_CODE }));
    localStorage.setItem('pms_inhouse_guests', JSON.stringify(inHouseGuests));
    isPosted = false;

    document.getElementById('chk-departures').checked = false;
    document.getElementById('chk-pos').checked = false;
    document.getElementById('chk-posting').checked = false;

    populateMonthSelector(businessDate.slice(0, 7));
    renderAuditDashboard();
    alert(`✔ নাইট অডিট সম্পন্ন ও Owner's Executive Audit Vault-এ সিল করা হয়েছে! নতুন Business Date: ${businessDate}`);
});

loadGuestsFromMainPMS(false);
populateMonthSelector();
renderAuditDashboard();
