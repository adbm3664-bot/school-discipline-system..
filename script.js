// የዛሬን ቀን ማሳየት
document.getElementById("currentDate").innerText = new Date().toLocaleDateString("am-ET");

// የባለቤት (Owner) ሚስጥር መግቢያ ኮድ (እዚህ ጋር መቀየር ትችላለህ)
const OWNER_SECRET_CODE = "OWNER2026";

// የተቀመጡ መረጃዎች
let records = JSON.parse(localStorage.getItem("school_v2_records")) || [];
let complaints = JSON.parse(localStorage.getItem("school_v2_complaints")) || [];
let pendingRequests = JSON.parse(localStorage.getItem("school_v2_pending")) || [];
let approvedUsers = JSON.parse(localStorage.getItem("school_v2_approved")) || [];
let currentUser = JSON.parse(localStorage.getItem("school_v2_user")) || null;

// በዚህ Browser ላይ ባለቤት መሆኑን ማረጋገጫ
let isOwnerBrowser = localStorage.getItem("school_v2_is_owner_browser") === "true";

// የተመረጠውን የ ID ፎቶ/ስካን በ Base64 መልክ ለማቆየት
let currentIdScanData = "";

// ባለቤት መሆኑን የሚፈትሽ ረዳት ተግባር
function isOwner() {
    return Boolean(currentUser && currentUser.role === "owner");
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
        ownerInput.classList.remove("hidden");
    } else {
        idInput.classList.remove("hidden");
        ownerInput.classList.add("hidden");
    }
}

// የ ID ስካን/ፎቶ ሲመረጥ መጠኑን አሳንሶ (Compress) Preview ማሳየት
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

    const reader = new FileReader();
    reader.onload = function (event) {
        const img = new Image();
        img.onload = function () {
            const canvas = document.createElement("canvas");
            const maxWidth = 480;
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

            currentIdScanData = canvas.toDataURL("image/jpeg", 0.65);
            previewImg.src = currentIdScanData;
            previewBox.classList.remove("hidden");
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
            const roleLabel = currentUser.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
            badge.innerText = `✅ ${roleLabel}: ${currentUser.name} (${currentUser.grade}) | መዝጋቢ ብቻ`;
            badge.className = "role-badge verified";
            // የክፍል አለቆች እና አስተማሪዎች Owner Panel ማየት ወይም Accept/Reject ማድረግ ፈጽሞ አይችሉም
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
    const role = document.getElementById("reqRoleSelect").value;
    const name = document.getElementById("reqName").value.trim();
    const grade = document.getElementById("reqGrade").value.trim();
    const userId = document.getElementById("reqUserId").value.trim();

    if (!userId) {
        alert("❌ እባክዎ የራስዎን ID ያስገቡ!");
        return;
    }

    if (!currentIdScanData) {
        alert("❌ እባክዎ የ ID ካርድ ስካን ወይም ፎቶ ያስገቡ!");
        return;
    }

    const normalizedId = userId.toLowerCase();
    const existsInPending = pendingRequests.some(req => req.userId.toLowerCase() === normalizedId);
    const existsInApproved = approvedUsers.some(usr => usr.userId.toLowerCase() === normalizedId);

    if (existsInPending || existsInApproved) {
        alert("⛔ ውድቅ ተደርጓል! ይህ ID (" + userId + ") ቀድሞ ተመዝግቧል። ሁለት ተመሳሳይ ID መጠቀም በጥብቅ የተከለከለ ነው!");
        return;
    }

    const newRequest = {
        id: Date.now(),
        role,
        name,
        grade,
        userId,
        idScan: currentIdScanData,
        requestedAt: new Date().toLocaleString("am-ET")
    };

    pendingRequests.unshift(newRequest);
    try {
        localStorage.setItem("school_v2_pending", JSON.stringify(pendingRequests));
    } catch (err) {
        alert("⚠️ የማከማቻ ቦታ (LocalStorage) በፎቶ ብዛት ሞልቷል። እባክዎ ትንሽ የፎቶ ፋይል ወይም የቆዩ ጥያቄዎችን ያጽዱ።");
        pendingRequests.shift();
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
        localStorage.setItem("school_v2_user", JSON.stringify(currentUser));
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
    const isStillPending = pendingRequests.some(req => req.userId.toLowerCase() === normalizedId);
    if (isStillPending) {
        alert("⏳ ጥያቄዎ ገና በባለቤቱ (Owner) አልጸደቀም። እባክዎ ባለቤቱ እስኪፈቅድልዎት ይጠብቁ።");
        return;
    }

    const foundUser = approvedUsers.find(usr => usr.userId.toLowerCase() === normalizedId);
    if (!foundUser) {
        alert("❌ ይህ ID አልተገኘም ወይም ውድቅ ተደርጓል! መጀመሪያ ከላይ የመግቢያ ጥያቄ ይላኩ።");
        return;
    }

    // የክፍል አለቃ ወይም አስተማሪ ሲገባ መዝጋቢ ብቻ ነው (owner መሆን አይችልም)
    currentUser = {
        ...foundUser,
        role: foundUser.role === "owner" ? "class_leader" : foundUser.role
    };
    localStorage.setItem("school_v2_user", JSON.stringify(currentUser));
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
            const roleLabel = req.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
            const scanThumb = req.idScan
                ? `<a href="${req.idScan}" target="_blank" title="ሙሉውን ለማየት ይጫኑ"><img src="${req.idScan}" alt="ID Scan" style="width:74px; height:48px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;"></a>`
                : `<span class="tag tag-amber">ምስል የለም</span>`;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${scanThumb}</td>
                <td><strong>${req.name}</strong></td>
                <td>${roleLabel}</td>
                <td>${req.grade}</td>
                <td><span class="tag tag-amber">${req.userId}</span></td>
                <td>${req.requestedAt}</td>
                <td>
                    <button type="button" class="btn-primary" style="padding: 5px 10px; margin-right: 5px;" onclick="approveRequest(${req.id})">✅ Accept</button>
                    <button type="button" class="btn-danger" style="padding: 5px 10px;" onclick="rejectRequest(${req.id})">❌ Reject</button>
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
            const roleLabel = usr.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
            const scanThumb = usr.idScan
                ? `<a href="${usr.idScan}" target="_blank"><img src="${usr.idScan}" alt="ID Scan" style="width:64px; height:42px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;"></a>`
                : `<span>-</span>`;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${scanThumb}</td>
                <td><strong>${usr.name}</strong></td>
                <td>${roleLabel}</td>
                <td>${usr.grade}</td>
                <td><span class="tag">${usr.userId}</span></td>
                <td>
                    <button type="button" class="btn-outline" style="padding: 4px 8px;" onclick="revokeUser('${usr.userId}')">ፈቃድ አንሳ</button>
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

    const index = pendingRequests.findIndex(r => r.id === reqId);
    if (index === -1) return;

    const approved = pendingRequests.splice(index, 1)[0];
    approvedUsers.unshift(approved);

    localStorage.setItem("school_v2_pending", JSON.stringify(pendingRequests));
    localStorage.setItem("school_v2_approved", JSON.stringify(approvedUsers));
    renderOwnerPanel();
    alert(`✅ የ ${approved.name} (ID: ${approved.userId}) ጥያቄ ጸድቋል!`);
}

function rejectRequest(reqId) {
    if (!isOwner()) {
        alert("⛔ የተከለከለ ነው! Reject ማድረግ የሚችለው ባለቤቱ (Owner) ብቻ ነው።");
        return;
    }

    const index = pendingRequests.findIndex(r => r.id === reqId);
    if (index === -1) return;

    const rejected = pendingRequests.splice(index, 1)[0];
    localStorage.setItem("school_v2_pending", JSON.stringify(pendingRequests));
    renderOwnerPanel();
    alert(`❌ የ ${rejected.name} ጥያቄ ውድቅ ተደርጓል።`);
}

function revokeUser(userId) {
    if (!isOwner()) {
        alert("⛔ የተከለከለ ነው! ፈቃድ ማንሳት የሚችለው ባለቤቱ (Owner) ብቻ ነው።");
        return;
    }

    approvedUsers = approvedUsers.filter(u => u.userId !== userId);
    localStorage.setItem("school_v2_approved", JSON.stringify(approvedUsers));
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
        const roleTitle = currentUser.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
        submitterInfo = `${roleTitle}: ${currentUser.name} (${currentUser.grade}) [ID: ${currentUser.userId}]`;
    }

    records.unshift({
        id: Date.now(),
        studentName,
        studentGrade,
        offenseType,
        offenseNote,
        submittedBy: submitterInfo,
        role: currentUser.role,
        time
    });

    localStorage.setItem("school_v2_records", JSON.stringify(records));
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
        id: Date.now(),
        complainantName,
        complaintGrade,
        targetStudent,
        complaintText,
        dateStr
    });

    localStorage.setItem("school_v2_complaints", JSON.stringify(complaints));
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
        r.studentName.toLowerCase().includes(filter) ||
        r.studentGrade.toLowerCase().includes(filter) ||
        r.submittedBy.toLowerCase().includes(filter)
    );

    filtered.forEach(item => {
        const tagClass = item.offenseType === "ረባሽ" ? "tag-red" : "tag-amber";
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${item.studentName}</strong></td>
            <td>${item.studentGrade}</td>
            <td><span class="tag ${tagClass}">${item.offenseType}</span></td>
            <td>${item.offenseNote}</td>
            <td>${item.submittedBy}</td>
            <td>${item.time}</td>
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
        const key = `${r.studentName.toLowerCase()}|${r.studentGrade.toLowerCase()}`;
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
            <td><strong>${student.studentName}</strong></td>
            <td>${student.studentGrade}</td>
            <td><span class="tag tag-red">${student.count} ጊዜ</span></td>
            <td>${student.lastReason}</td>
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
                <span><strong>አቅራቢ:</strong> ${c.complainantName} (${c.complaintGrade})</span>
                <span><strong>ተማሪ:</strong> ${c.targetStudent}</span>
                <span>${c.dateStr}</span>
            </div>
            <div>${c.complaintText}</div>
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
        localStorage.setItem("school_v2_user", JSON.stringify(currentUser));
    }
    updateRoleUI();
    renderAll();
}

// ጅማሬ
initSession();
