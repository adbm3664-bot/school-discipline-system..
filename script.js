// የዛሬን ቀን ማሳየት
document.getElementById("currentDate").innerText = new Date().toLocaleDateString("am-ET");

// የባለቤት (Owner) ሚስጥር መግቢያ ኮድ
const OWNER_SECRET_CODE = "OWNER2026";

// ደህንነቱ የተጠበቀ LocalStorage ረዳቶች
function safeLoad(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
        return fallback;
    }
}

function safeSave(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        return false;
    }
}

// የተቀመጡ መረጃዎች
let records = safeLoad("school_v2_records", []);
let complaints = safeLoad("school_v2_complaints", []);
let pendingRequests = safeLoad("school_v2_pending", []);
let approvedUsers = safeLoad("school_v2_approved", []);
let currentUser = safeLoad("school_v2_user", null);

// በዚህ Browser ላይ ባለቤት መሆኑን ማረጋገጫ
let isOwnerBrowser = localStorage.getItem("school_v2_is_owner_browser") === "true";

// የተመረጠውን የ ID ፎቶ/ስካን በ Base64 መልክ ለማቆየት
let currentIdScanData = "";

// HTML injection ለመከላከል መሸፈኛ
function escapeHTML(str = "") {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// ባለቤት መሆኑን የሚፈትሽ ጠንካራ ተግባር
function isOwner() {
    return Boolean(currentUser && currentUser.role === "owner" && currentUser.userId === "OWNER");
}

// ገጽ መቀያየሪያ (Page 1 / Page 2)
function goToPage(pageNumber) {
    document.getElementById("page1").classList.toggle("active", pageNumber === 1);
    document.getElementById("page2").classList.toggle("active", pageNumber === 2);
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// የመግቢያ ሳጥን መቀያየሪያ (Approved User ID vs Owner Secret Code)
function toggleLoginFields() {
    const loginType = document.getElementById("loginTypeSelect").value;
    const idInput = document.getElementById("loginUserId");
    const ownerInput = document.getElementById("ownerCodeInput");

    if (loginType === "owner") {
        idInput.classList.add("hidden");
        idInput.required = false;
        ownerInput.classList.remove("hidden");
    } else {
        idInput.classList.remove("hidden");
        ownerInput.classList.add("hidden");
    }
}

// የ ID ስካን/ፎቶ ሲመረጥ ማጣራት፣ ማሳነስ እና Preview ማሳየት
document.getElementById("reqIdScan").addEventListener("change", function (e) {
    const file = e.target.files[0];
    const previewBox = document.getElementById("idScanPreviewBox");
    const previewImg = document.getElementById("idScanPreviewImg");

    if (!file) {
        currentIdScanData = "";
        previewBox.classList.add("hidden");
        return;
    }

    if (!file.type.startsWith("image/")) {
        alert("❌ እባክዎ የምስል (Image) ፋይል ብቻ ይምረጡ!");
        this.value = "";
        currentIdScanData = "";
        previewBox.classList.add("hidden");
        return;
    }

    // እስከ 8MB ያሉ ምስሎችን ተቀብሎ ወደ ትንሽ መጠን ይጨምቃል
    if (file.size > 8 * 1024 * 1024) {
        alert("❌ የፎቶ ፋይሉ መጠን በጣም ትልቅ ነው (ከ 8MB ያነሰ ይሁን)!");
        this.value = "";
        currentIdScanData = "";
        previewBox.classList.add("hidden");
        return;
    }

    const reader = new FileReader();
    reader.onload = function (event) {
        const img = new Image();
        img.onload = function () {
            const canvas = document.createElement("canvas");
            const maxWidth = 460;
            let width = img.width;
            let height = img.height;

            if (width > maxWidth) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);

            currentIdScanData = canvas.toDataURL("image/jpeg", 0.62);
            previewImg.src = currentIdScanData;
            previewBox.classList.remove("hidden");
        };
        img.onerror = function () {
            alert("❌ ምስሉን ማንበብ አልተቻለም። ሌላ ፎቶ ይሞክሩ።");
            currentIdScanData = "";
            previewBox.classList.add("hidden");
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
});

// የፈቃድ ሁኔታ ማዘመን (Owner Panel ለባለቤቱ ብቻ፤ አለቆች መመዝገብ ብቻ!)
function updateRoleUI() {
    const badge = document.getElementById("roleBadge");
    const logoutBtn = document.getElementById("logoutBtn");
    const lockedBox = document.getElementById("entryLockedBox");
    const entryFormCard = document.getElementById("entryFormCard");
    const ownerPanelCard = document.getElementById("ownerPanelCard");
    const leaderNote = document.getElementById("leaderRestrictionNote");

    if (currentUser) {
        logoutBtn.classList.remove("hidden");
        lockedBox.classList.add("hidden");
        entryFormCard.classList.remove("hidden");

        if (isOwner()) {
            badge.innerText = "👑 ባለቤት (Owner — ሙሉ ቁጥጥር)";
            badge.className = "role-badge verified";
            ownerPanelCard.classList.remove("hidden");
            leaderNote.innerText = "👑 እንደ ባለቤት (Owner) ጥፋት መመዝገብም ሆነ ጥያቄዎችን ማጽደቅ/ውድቅ ማድረግ ይችላሉ።";
            renderOwnerPanel();
        } else {
            const roleLabel = currentUser.role === "teacher" ? "አስተማሪ" : "የክፍል አለቃ";
            badge.innerText = `✅ ${roleLabel}: ${escapeHTML(currentUser.name)} (${escapeHTML(currentUser.grade)}) | መዝጋቢ ብቻ`;
            badge.className = "role-badge verified";
            ownerPanelCard.classList.add("hidden");
            document.getElementById("pendingRequestsBody").innerHTML = "";
            document.getElementById("approvedUsersBody").innerHTML = "";
            leaderNote.innerText = "🔒 የክፍል አለቆች/አስተማሪዎች ስምና ጥፋት መመዝገብ ብቻ ይችላሉ። Accept / Reject ማድረግ የሚችለው ባለቤቱ ብቻ ነው።";
        }
    } else {
        badge.innerText = "እንግዳ (ተመልካች ብቻ)";
        badge.className = "role-badge guest";
        logoutBtn.classList.add("hidden");
        lockedBox.classList.remove("hidden");
        entryFormCard.classList.add("hidden");
        ownerPanelCard.classList.add("hidden");
    }
}

// 1. አዲስ የመግቢያ ጥያቄ መላክ (ID Scan + Unique ID Validation)
document.getElementById("requestAccessForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const role = document.getElementById("reqRoleSelect").value === "teacher" ? "teacher" : "class_leader";
    const name = document.getElementById("reqName").value.trim();
    const grade = document.getElementById("reqGrade").value.trim();
    const userId = document.getElementById("reqUserId").value.trim();

    if (!name || !grade || !userId) {
        alert("❌ እባክዎ ስም፣ ክፍል እና ልዩ ID በትክክል ያስገቡ!");
        return;
    }

    if (!currentIdScanData) {
        alert("❌ እባክዎ የ ID ካርድ ስካን ወይም ፎቶ ያስገቡ!");
        return;
    }

    const normalizedId = userId.toLowerCase();
    const existsInPending = pendingRequests.some(req => String(req.userId).toLowerCase() === normalizedId);
    const existsInApproved = approvedUsers.some(usr => String(usr.userId).toLowerCase() === normalizedId);

    if (existsInPending || existsInApproved || normalizedId === "owner") {
        alert("⛔ ውድቅ ተደርጓል! ይህ ID (" + userId + ") ቀድሞ ተመዝግቧል። ሁለት ተመሳሳይ ID መጠቀም በጥብቅ የተከለከለ ነው!");
        return;
    }

    const newRequest = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        role,
        name,
        grade,
        userId,
        idScan: currentIdScanData,
        requestedAt: new Date().toLocaleString("am-ET")
    };

    pendingRequests.unshift(newRequest);
    if (!safeSave("school_v2_pending", pendingRequests)) {
        pendingRequests.shift();
        alert("⚠️ የማከማቻ ቦታ (LocalStorage) በፎቶ ብዛት ሞልቷል። እባክዎ አንዳንድ የቆዩ ጥያቄዎችን ያጽዱ።");
        return;
    }

    this.reset();
    currentIdScanData = "";
    document.getElementById("idScanPreviewBox").classList.add("hidden");
    document.getElementById("idScanPreviewImg").src = "";

    if (isOwner()) {
        renderOwnerPanel();
    }
    alert("📩 የመግቢያ ጥያቄዎ እና የ ID ስካንዎ ወደ ባለቤቱ (Owner) ተልኳል! ባለቤቱ ሲያጸድቀው በ ID-ዎ (" + userId + ") መግባት ይችላሉ።");
});

// 2. ፈቃድ ያገኘ ተጠቃሚ ወይም ባለቤት መግቢያ (Login)
document.getElementById("loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const loginType = document.getElementById("loginTypeSelect").value;

    if (loginType === "owner") {
        const enteredCode = document.getElementById("ownerCodeInput").value.trim();
        if (enteredCode !== OWNER_SECRET_CODE) {
            alert("❌ የተሳሳተ የባለቤት (Owner) ኮድ!");
            return;
        }
        localStorage.setItem("school_v2_is_owner_browser", "true");
        isOwnerBrowser = true;

        currentUser = { role: "owner", name: "Owner", grade: "Admin", userId: "OWNER" };
        safeSave("school_v2_user", currentUser);
        document.getElementById("ownerCodeInput").value = "";
        updateRoleUI();
        alert("👑 እንኳን ደህና መጡ ባለቤት! ይህ Browser ከአሁን በኋላ ያለ ኮድ በቀጥታ ይከፍትልዎታል።");
        return;
    }

    const enteredId = document.getElementById("loginUserId").value.trim();
    if (!enteredId) {
        alert("❌ እባክዎ ID-ዎን ያስገቡ!");
        return;
    }

    const normalizedId = enteredId.toLowerCase();
    const isStillPending = pendingRequests.some(req => String(req.userId).toLowerCase() === normalizedId);
    if (isStillPending) {
        alert("⏳ ጥያቄዎ ገና በባለቤቱ (Owner) አልጸደቀም። እባክዎ ባለቤቱ እስኪፈቅድልዎት ይጠብቁ።");
        return;
    }

    const foundUser = approvedUsers.find(usr => String(usr.userId).toLowerCase() === normalizedId);
    if (!foundUser) {
        alert("❌ ይህ ID አልተገኘም ወይም ውድቅ ተደርጓል! መጀመሪያ ከላይ የመግቢያ ጥያቄ ይላኩ።");
        return;
    }

    currentUser = {
        role: foundUser.role === "teacher" ? "teacher" : "class_leader",
        name: foundUser.name,
        grade: foundUser.grade,
        userId: foundUser.userId,
        idScan: foundUser.idScan || ""
    };
    safeSave("school_v2_user", currentUser);
    document.getElementById("loginUserId").value = "";
    updateRoleUI();
    alert(`✅ እንኳን ደህና መጡ ${currentUser.name}! ጥፋት መመዝገብ ብቻ ይችላሉ (ማጽደቅ የባለቤቱ ብቻ ነው)።`);
});

function logoutRole() {
    currentUser = null;
    localStorage.removeItem("school_v2_user");
    initSession();
}

// 3. የባለቤት (Owner) ብቸኛ ተግባራት፦ Accept / Reject / Revoke
function renderOwnerPanel() {
    if (!isOwner()) return;

    const pendingBody = document.getElementById("pendingRequestsBody");
    const approvedBody = document.getElementById("approvedUsersBody");
    const badge = document.getElementById("pendingCountBadge");

    badge.innerText = `${pendingRequests.length} በመጠባበቅ ላይ`;
    pendingBody.innerHTML = "";

    if (pendingRequests.length === 0) {
        pendingBody.innerHTML = `<tr><td colspan="7">በመጠባበቅ ላይ ያለ አዲስ ጥያቄ የለም።</td></tr>`;
    } else {
        pendingRequests.forEach(req => {
            const roleLabel = req.role === "teacher" ? "አስተማሪ" : "የክፍል አለቃ";
            const scanThumb = req.idScan
                ? `<a href="${req.idScan}" target="_blank" rel="noopener noreferrer" title="ሙሉውን ለማየት ይጫኑ"><img src="${req.idScan}" alt="ID Scan" style="width:76px; height:50px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;"></a>`
                : `<span class="tag tag-amber">ምስል የለም</span>`;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${scanThumb}</td>
                <td><strong>${escapeHTML(req.name)}</strong></td>
                <td>${roleLabel}</td>
                <td>${escapeHTML(req.grade)}</td>
                <td><span class="tag tag-amber">${escapeHTML(req.userId)}</span></td>
                <td>${escapeHTML(req.requestedAt)}</td>
                <td>
                    <button type="button" class="btn-primary" style="padding: 6px 11px; margin-right: 5px;" onclick="approveRequest(${Number(req.id)})">✅ Accept</button>
                    <button type="button" class="btn-danger" style="padding: 6px 11px;" onclick="rejectRequest(${Number(req.id)})">❌ Reject</button>
                </td>
            `;
            pendingBody.appendChild(tr);
        });
    }

    approvedBody.innerHTML = "";
    if (approvedUsers.length === 0) {
        approvedBody.innerHTML = `<tr><td colspan="6">እስካሁን ፈቃድ ያገኘ ተጠቃሚ የለም።</td></tr>`;
    } else {
        approvedUsers.forEach(usr => {
            const roleLabel = usr.role === "teacher" ? "አስተማሪ" : "የክፍል አለቃ";
            const scanThumb = usr.idScan
                ? `<a href="${usr.idScan}" target="_blank" rel="noopener noreferrer"><img src="${usr.idScan}" alt="ID Scan" style="width:66px; height:44px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;"></a>`
                : `<span>-</span>`;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${scanThumb}</td>
                <td><strong>${escapeHTML(usr.name)}</strong></td>
                <td>${roleLabel}</td>
                <td>${escapeHTML(usr.grade)}</td>
                <td><span class="tag">${escapeHTML(usr.userId)}</span></td>
                <td>
                    <button type="button" class="btn-outline" style="padding: 5px 10px;" onclick="revokeUser('${escapeHTML(usr.userId)}')">ፈቃድ አንሳ</button>
                </td>
            `;
            approvedBody.appendChild(tr);
        });
    }
}

function approveRequest(reqId) {
    if (!isOwner()) {
        alert("⛔ የተከለከለ ነው! Accept ማድረግ የሚችለው ባለቤቱ (Owner) ብቻ ነው።");
        return;
    }

    const index = pendingRequests.findIndex(r => Number(r.id) === Number(reqId));
    if (index === -1) return;

    const approved = pendingRequests.splice(index, 1)[0];
    approvedUsers.unshift(approved);

    safeSave("school_v2_pending", pendingRequests);
    safeSave("school_v2_approved", approvedUsers);
    renderOwnerPanel();
    alert(`✅ የ ${approved.name} (ID: ${approved.userId}) ጥያቄ ጸድቋል!`);
}

function rejectRequest(reqId) {
    if (!isOwner()) {
        alert("⛔ የተከለከለ ነው! Reject ማድረግ የሚችለው ባለቤቱ (Owner) ብቻ ነው።");
        return;
    }

    const index = pendingRequests.findIndex(r => Number(r.id) === Number(reqId));
    if (index === -1) return;

    const rejected = pendingRequests.splice(index, 1)[0];
    safeSave("school_v2_pending", pendingRequests);
    renderOwnerPanel();
    alert(`❌ የ ${rejected.name} ጥያቄ ውድቅ ተደርጓል።`);
}

function revokeUser(userId) {
    if (!isOwner()) {
        alert("⛔ የተከለከለ ነው! ፈቃድ ማንሳት የሚችለው ባለቤቱ (Owner) ብቻ ነው።");
        return;
    }

    approvedUsers = approvedUsers.filter(u => String(u.userId) !== String(userId));
    safeSave("school_v2_approved", approvedUsers);
    renderOwnerPanel();
}

// 4. ረባሽ / ጥፋት መመዝገብ (መሰረዝ የለም!)
document.getElementById("disciplineForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!currentUser) {
        alert("መጀመሪያ ፈቃድ ባገኘ ID ወይም በባለቤት ኮድ ይግቡ!");
        return;
    }

    const studentName = document.getElementById("studentName").value.trim();
    const studentGrade = document.getElementById("studentGrade").value.trim();
    const offenseType = document.getElementById("offenseType").value;
    const offenseNote = document.getElementById("offenseNote").value.trim();
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    let submitterInfo = "";
    if (isOwner()) {
        submitterInfo = "👑 ባለቤት (Owner)";
    } else {
        const roleTitle = currentUser.role === "teacher" ? "አስተማሪ" : "የክፍል አለቃ";
        submitterInfo = `${roleTitle}: ${currentUser.name} (${currentUser.grade}) [ID: ${currentUser.userId}]`;
    }

    records.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        studentName,
        studentGrade,
        offenseType,
        offenseNote,
        submittedBy: submitterInfo,
        role: isOwner() ? "owner" : currentUser.role,
        time
    });

    safeSave("school_v2_records", records);
    this.reset();
    renderAll();
});

// 5. ቅሬታ ማስገባት
document.getElementById("complaintForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const complainantName = document.getElementById("complainantName").value.trim();
    const complaintGrade = document.getElementById("complaintGrade").value.trim();
    const targetStudent = document.getElementById("targetStudent").value.trim() || "አልተጠቀሰም";
    const complaintText = document.getElementById("complaintText").value.trim();
    const dateStr = new Date().toLocaleString("am-ET");

    complaints.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        complainantName,
        complaintGrade,
        targetStudent,
        complaintText,
        dateStr
    });

    safeSave("school_v2_complaints", complaints);
    this.reset();
    renderComplaints();
    alert("📩 ቅሬታዎ ተመዝግቧል።");
});

// ፍለጋ
document.getElementById("searchRecords").addEventListener("input", function () {
    renderRecordsTable(this.value.toLowerCase());
});

// ጠረጴዛዎችን እና ቁጥሮችን ማሳየት
function renderRecordsTable(filter = "") {
    const tbody = document.getElementById("disciplineTableBody");
    tbody.innerHTML = "";

    const filtered = records.filter(r =>
        String(r.studentName).toLowerCase().includes(filter) ||
        String(r.studentGrade).toLowerCase().includes(filter) ||
        String(r.submittedBy).toLowerCase().includes(filter)
    );

    filtered.forEach(item => {
        const tagClass = item.offenseType === "ረባሽ" ? "tag-red" : "tag-amber";
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${escapeHTML(item.studentName)}</strong></td>
            <td>${escapeHTML(item.studentGrade)}</td>
            <td><span class="tag ${tagClass}">${escapeHTML(item.offenseType)}</span></td>
            <td>${escapeHTML(item.offenseNote)}</td>
            <td>${escapeHTML(item.submittedBy)}</td>
            <td>${escapeHTML(item.time)}</td>
            <td><span class="locked-pill">🔒 መሰረዝ አይቻልም</span></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderBlacklist() {
    const tbody = document.getElementById("blacklistTableBody");
    tbody.innerHTML = "";

    const grouped = {};
    records.forEach(r => {
        const key = `${String(r.studentName).toLowerCase()}|${String(r.studentGrade).toLowerCase()}`;
        if (!grouped[key]) {
            grouped[key] = {
                studentName: r.studentName,
                studentGrade: r.studentGrade,
                count: 0,
                lastReason: r.offenseNote
            };
        }
        grouped[key].count += 1;
        grouped[key].lastReason = r.offenseNote;
    });

    const blacklisted = Object.values(grouped).filter(s => s.count >= 3);
    document.getElementById("blacklistCount").innerText = blacklisted.length;

    if (blacklisted.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5">እስካሁን Blacklist የተገባ ተማሪ የለም (3+ ጥፋት ሲኖር ይገባል)።</td></tr>`;
        return;
    }

    blacklisted.forEach(student => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${escapeHTML(student.studentName)}</strong></td>
            <td>${escapeHTML(student.studentGrade)}</td>
            <td><span class="tag tag-red">${student.count} ጊዜ</span></td>
            <td>${escapeHTML(student.lastReason)}</td>
            <td><span class="tag tag-red">⛔ BLACKLIST</span></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderComplaints() {
    const list = document.getElementById("complaintsList");
    list.innerHTML = "";

    if (complaints.length === 0) {
        list.innerHTML = `<p class="hint">እስካሁን የገባ ቅሬታ የለም።</p>`;
        return;
    }

    complaints.forEach(c => {
        const div = document.createElement("div");
        div.className = "complaint-item";
        div.innerHTML = `
            <div class="complaint-meta">
                <span><strong>አቅራቢ:</strong> ${escapeHTML(c.complainantName)} (${escapeHTML(c.complaintGrade)})</span>
                <span><strong>ተማሪ:</strong> ${escapeHTML(c.targetStudent)}</span>
                <span>${escapeHTML(c.dateStr)}</span>
            </div>
            <div>${escapeHTML(c.complaintText)}</div>
        `;
        list.appendChild(div);
    });
}

function updateStats() {
    document.getElementById("totalReports").innerText = records.length;
    document.getElementById("leaderReports").innerText = records.filter(r => r.role === "class_leader").length;
    document.getElementById("teacherReports").innerText = records.filter(r => r.role === "teacher").length;
}

function renderAll() {
    updateStats();
    renderRecordsTable(document.getElementById("searchRecords").value.toLowerCase());
    renderBlacklist();
    renderComplaints();
}

// የመጀመሪያ መግቢያ (በዚህ Browser ላይ ባለቤት ከሆነ በራስ-ሰር Owner ይሆናል)
function initSession() {
    if (isOwnerBrowser && !currentUser) {
        currentUser = { role: "owner", name: "Owner", grade: "Admin", userId: "OWNER" };
        safeSave("school_v2_user", currentUser);
    }
    updateRoleUI();
    renderAll();
}

// ጅማሬ
initSession();
