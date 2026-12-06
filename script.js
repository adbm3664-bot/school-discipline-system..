// የዛሬን ቀን ማሳየት
document.getElementById("currentDate").innerText = new Date().toLocaleDateString("am-ET");

// የአድሚን መግቢያ ኮዶች (ለክፍል አለቆች እና ለአስተማሪዎች)
const ADMIN_CODES = {
    class_leader: "CLASS2026",
    teacher: "TEACH2026"
};

// የተቀመጡ መረጃዎች
let records = JSON.parse(localStorage.getItem("school_v2_records")) || [];
let complaints = JSON.parse(localStorage.getItem("school_v2_complaints")) || [];
let currentUser = JSON.parse(localStorage.getItem("school_v2_user")) || null;

// ገጽ መቀያየሪያ (Page 1 / Page 2)
function goToPage(pageNumber) {
    document.getElementById("page1").classList.toggle("active", pageNumber === 1);
    document.getElementById("page2").classList.toggle("active", pageNumber === 2);
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// የፈቃድ ሁኔታ ማዘመን
function updateRoleUI() {
    const badge = document.getElementById("roleBadge");
    const logoutBtn = document.getElementById("logoutBtn");
    const lockedBox = document.getElementById("entryLockedBox");
    const entryFormCard = document.getElementById("entryFormCard");

    if (currentUser) {
        const roleLabel = currentUser.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";
        badge.innerText = `✅ ${roleLabel}: ${currentUser.name}`;
        badge.className = "role-badge verified";
        logoutBtn.classList.remove("hidden");
        lockedBox.classList.add("hidden");
        entryFormCard.classList.remove("hidden");
    } else {
        badge.innerText = "እንግዳ (ተመልካች ብቻ)";
        badge.className = "role-badge guest";
        logoutBtn.classList.add("hidden");
        lockedBox.classList.remove("hidden");
        entryFormCard.classList.add("hidden");
    }
}

// የአድሚን ኮድ ማረጋገጥ
document.getElementById("accessForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const role = document.getElementById("roleSelect").value;
    const name = document.getElementById("leaderName").value.trim();
    const code = document.getElementById("accessCode").value.trim();

    if (code !== ADMIN_CODES[role]) {
        alert("❌ የተሳሳተ የአድሚን ኮድ! እባክዎ ትክክለኛ ኮድ ያስገቡ።");
        return;
    }

    currentUser = { role, name };
    localStorage.setItem("school_v2_user", JSON.stringify(currentUser));
    document.getElementById("accessCode").value = "";
    updateRoleUI();
    alert("✅ ፈቃድ ተረጋግጧል። አሁን መመዝገብ ይችላሉ (መሰረዝ ግን አይቻልም)።");
});

function logoutRole() {
    currentUser = null;
    localStorage.removeItem("school_v2_user");
    updateRoleUI();
}

// ረባሽ / ጥፋት መመዝገብ (መሰረዝ የለም!)
document.getElementById("disciplineForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!currentUser) {
        alert("መጀመሪያ በክፍል አለቃ ወይም በአስተማሪ የአድሚን ኮድ ይግቡ!");
        return;
    }

    const studentName = document.getElementById("studentName").value.trim();
    const studentGrade = document.getElementById("studentGrade").value.trim();
    const offenseType = document.getElementById("offenseType").value;
    const offenseNote = document.getElementById("offenseNote").value.trim();
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const roleTitle = currentUser.role === "class_leader" ? "የክፍል አለቃ" : "አስተማሪ";

    records.unshift({
        id: Date.now(),
        studentName,
        studentGrade,
        offenseType,
        offenseNote,
        submittedBy: `${roleTitle}: ${currentUser.name}`,
        role: currentUser.role,
        time
    });

    localStorage.setItem("school_v2_records", JSON.stringify(records));
    this.reset();
    renderAll();
});

// ቅሬታ ማስገባት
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

    // በተማሪ ስም እና ክፍል በመጠቀም ስንት ጊዜ እንደተመዘገበ ማስላት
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

// ጅማሬ
updateRoleUI();
renderAll();
