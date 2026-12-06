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

// የፈቃድ ሁኔታ ማዘመን
function updateRoleUI() {
    const badge = document.getElementById("roleBadge");
    const logoutBtn = document.getElementById("logoutBtn");
    const lockedBox = document.getElementById("entryLockedBox");
    const entryFormCard = document.getElementById("entryFormCard");
    const ownerPanelCard = document.getElementById("ownerPanelCard");

    if (currentUser) {
        logoutBtn.classList.remove("hidden");
        lockedBox.classList.add("hidden");
        entryFormCard.classList.remove("hidden");

        if (currentUser.role === "owner") {
            badge.innerText = "👑 ባለቤት (Owner Admin)";
            badge.className = "role-badge verified";
            ownerPanelCard.classList.remove("hidden");
            renderOwnerPanel();
        } else {
            const roleLabel = currentUser.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
            badge.innerText = `✅ ${roleLabel}: ${currentUser.name} (${currentUser.grade}) | ID: ${currentUser.userId}`;
            badge.className = "role-badge verified";
            ownerPanelCard.classList.add("hidden");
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

// 1. አዲስ የመግቢያ ጥያቄ መላክ (ተመሳሳይ ID ወዲያውኑ ውድቅ ይሆናል!)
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
        requestedAt: new Date().toLocaleString("am-ET")
    };

    pendingRequests.unshift(newRequest);
    localStorage.setItem("school_v2_pending", JSON.stringify(pendingRequests));

    this.reset();
    if (currentUser && currentUser.role === "owner") {
        renderOwnerPanel();
    }
    alert("📩 የመግቢያ ጥያቄዎ በተሳካ ሁኔታ ወደ ባለቤቱ (Owner) ተልኳል! ባለቤቱ ሲያጸድቀው በ ID-ዎ (" + userId + ") መግባት ይችላሉ።");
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
        // በዚህ Browser ላይ ባለቤት መሆኑን ማስቀመጥ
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

    currentUser = foundUser;
    localStorage.setItem("school_v2_user", JSON.stringify(currentUser));
    document.getElementById("loginUserId").value = "";
    updateRoleUI();
    alert(`✅ እንኳን ደህና መጡ ${foundUser.name}! አሁን መመዝገብ ይችላሉ።`);
});

function logoutRole() {
    currentUser = null;
    localStorage.removeItem("school_v2_user");
    // ማስታወሻ፦ school_v2_is_owner_browser አይጠፋም ስለዚህ ገጹን ስትከፍት እንደገና በራስ-ሰር Owner ይሆናል
    initSession();
}

// 3. የባለቤት (Owner) ተግባራት፦ Accept / Reject / Remove
function renderOwnerPanel() {
    const pendingBody = document.getElementById("pendingRequestsBody");
    const approvedBody = document.getElementById("approvedUsersBody");
    const badge = document.getElementById("pendingCountBadge");

    badge.innerText = `${pendingRequests.length} በመጠባበቅ ላይ`;
    pendingBody.innerHTML = "";

    if (pendingRequests.length === 0) {
        pendingBody.innerHTML = `<tr><td colspan="6">በመጠባበቅ ላይ ያለ አዲስ ጥያቄ የለም።</td></tr>`;
    } else {
        pendingRequests.forEach(req => {
            const roleLabel = req.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
            const tr = document.createElement("tr");
            tr.innerHTML = `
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
        approvedBody.innerHTML = `<tr><td colspan="5">እስካሁን ፈቃድ ያገኘ ተጠቃሚ የለም።</td></tr>`;
    } else {
        approvedUsers.forEach(usr => {
            const roleLabel = usr.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
            const tr = document.createElement("tr");
            tr.innerHTML = `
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
    const index = pendingRequests.findIndex(r => r.id === reqId);
    if (index === -1) return;

    const rejected = pendingRequests.splice(index, 1)[0];
    localStorage.setItem("school_v2_pending", JSON.stringify(pendingRequests));
    renderOwnerPanel();
    alert(`❌ የ ${rejected.name} ጥያቄ ውድቅ ተደርጓል።`);
}

function revokeUser(userId) {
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
    if (currentUser.role === "owner") {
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
