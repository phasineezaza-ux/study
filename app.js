import { categories, categoryOptions, courseGroups, transcriptCourses } from "./data.js";

const terms = [
  ["2023-1", "ปี 1 · ต้น"],
  ["2023-2", "ปี 1 · ปลาย"],
  ["2024-1", "ปี 2 · ต้น"],
  ["2024-2", "ปี 2 · ปลาย"],
  ["2025-1", "ปี 3 · ต้น"],
  ["2025-2", "ปี 3 · ปลาย"],
  ["2026-1", "ปี 4 · ต้น"],
  ["2026-2", "ปี 4 · ปลาย"],
];

const state = {
  records: [...transcriptCourses],
  hasTranscript: false,
  categories: new Map(),
  latestImport: "Transcript_Phasinee_Petchan.pdf (ตัวอย่าง)",
  transcriptCredits: 122,
  studentName: "Phasinee Petchan",
  studentId: "6621650388",
  gpax: "2.30",
  // สถานะการชำระเงิน: 'unpaid' | 'pending' | 'paid'
  paymentStatus: "unpaid",
  paymentQueue: [
    {
      id: "PAY-2569001",
      studentId: "6521650112",
      studentName: "นายธนกฤต ใจดี",
      fileName: "Transcript_6521650112.pdf",
      amount: "29.00 ฿",
      slipInfo: "slip_kbank_0912.jpg",
      status: "approved",
      isCurrentSession: false,
    },
    {
      id: "PAY-2569002",
      studentId: "6621650491",
      studentName: "นางสาวกัญญารัตน์ รักเรียน",
      fileName: "Transcript_6621650491.pdf",
      amount: "29.00 ฿",
      slipInfo: "slip_scb_1045.jpg",
      status: "approved",
      isCurrentSession: false,
    },
  ],
};

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const termName = (term) => terms.find(([key]) => key === term)?.[1] ?? term;
const isPassing = (grade) => /^[A-D][+-]?$/.test(grade);
const gradeClass = (grade) => {
  if (grade === "N") return "grade-current";
  if (grade === "W") return "grade-withdraw";
  if (grade === "F") return "grade-fail";
  return isPassing(grade) ? "grade-pass" : "grade-empty";
};

function recordsFor(code) {
  return state.records.filter((record) => record.code === code);
}

function sectionsFor(group) {
  return group.sections ?? [{ title: "", notes: group.notes, courses: group.courses }];
}

function coursesFor(group) {
  return sectionsFor(group).flatMap(({ courses }) => courses);
}

function displayCode([code, , , suffix = "65"]) {
  return suffix ? `${code}-${suffix}` : code;
}

function renderCourseTable(group, query = "") {
  const queryLower = query.trim().toLowerCase();
  const visibleSections = sectionsFor(group).map((section) => ({
    ...section,
    courses: section.courses.filter(([code, name, credits, suffix]) => (
      !queryLower || `${code}-${suffix ?? ""} ${name} ${credits}`.toLowerCase().includes(queryLower)
    )),
  })).filter((section) => section.courses.length);
  if (!visibleSections.length) return "";

  const headers = `<thead><tr>
    <th class="code-col">รหัสวิชา</th>
    <th class="name-col">ชื่อวิชา</th>
    <th class="credits-col">หน่วยกิต</th>
    ${terms.map(([, label]) => {
      const [year, semester] = label.split(" · ");
      return `<th class="term-col">${year} /<br>${semester}</th>`;
    }).join("")}
    <th class="spacer-col" aria-label="ช่องว่าง"></th>
    <th class="grade-col">ระดับคะแนน</th>
  </tr></thead>`;

  const renderCourseRow = ([code, name, credits, suffix]) => {
    const records = recordsFor(code);
    const cells = terms.map(([term]) => {
      const grades = records.filter((record) => record.term === term);
      if (!grades.length) return '<td class="term-cell"></td>';
      return `<td class="term-cell">${grades.map((record) => (
        `<span class="grade-pill ${gradeClass(record.grade)}" title="${escapeHtml(record.name)}">${escapeHtml(record.grade)}</span>`
      )).join("")}</td>`;
    }).join("");

    const latest = records.reduce((current, record) => {
      if (!current) return record;
      const currentIndex = terms.findIndex(([term]) => term === current.term);
      const recordIndex = terms.findIndex(([term]) => term === record.term);
      return recordIndex >= currentIndex ? record : current;
    }, null);
    const grade = latest
      ? `<span class="grade-pill ${gradeClass(latest.grade)}" title="ผลล่าสุด: ${escapeHtml(termName(latest.term))}">${escapeHtml(latest.grade)}</span>`
      : "";

    return `<tr class="course-row"><td>${escapeHtml(displayCode([code, name, credits, suffix]))}</td><td class="course-name">${escapeHtml(name)}</td><td class="credit-cell">${credits}</td>${cells}<td class="spacer-cell"></td><td class="term-cell">${grade}</td></tr>`;
  };
  const columnCount = terms.length + 5;
  const rows = visibleSections.map((section) => [
    section.title ? `<tr class="subsection-row"><th colspan="${columnCount}">${escapeHtml(section.title)}</th></tr>` : "",
    ...(section.notes ?? []).map((note) => `<tr class="instruction-row"><td colspan="${columnCount}">${escapeHtml(note)}</td></tr>`),
    ...section.courses.map(renderCourseRow),
  ].join("")).join("");

  return `<section class="course-section" data-group="${group.id}">
    ${group.hideSectionHeading ? "" : `<div class="section-heading"><strong>${escapeHtml(group.name)}</strong></div>`}
    <table class="data-table">${headers}<tbody>${rows}</tbody></table>
  </section>`;
}

function getConfirmedCredits(categoryId) {
  const codes = new Set();
  courseGroups.forEach((group) => {
    if (group.category === categoryId) {
      coursesFor(group).forEach(([code]) => {
        if (recordsFor(code).some(({ grade }) => isPassing(grade))) codes.add(code);
      });
    }
  });
  if (categoryId !== "general" && categoryId !== "elective" && categoryId !== "free") {
    return [...codes].reduce((sum, code) => {
      const course = courseGroups.flatMap(coursesFor).find(([courseCode]) => courseCode === code);
      return sum + (course?.[2] ?? 0);
    }, 0);
  }
  const assignedCredits = new Map();
  courseGroups.filter((group) => group.category === categoryId).forEach((group) => {
    coursesFor(group).forEach(([code, , credits]) => {
      if (recordsFor(code).some(({ grade }) => isPassing(grade))) assignedCredits.set(code, credits);
    });
  });
  state.records.forEach(({ code, grade, credits }) => {
    if (state.categories.get(code) === categoryId && isPassing(grade) && !assignedCredits.has(code)) {
      assignedCredits.set(code, credits);
    }
  });
  return [...assignedCredits.values()].reduce((sum, credits) => sum + credits, 0);
}

function renderCategorySummary() {
  $("#category-summary").innerHTML = categories.map((category) => {
    const credits = getConfirmedCredits(category.id);
    const percent = Math.min(100, (credits / category.minimum) * 100);
    return `<div class="category-row"><div class="category-top"><strong>${category.name}</strong><span><b>${credits}</b> / ${category.minimum} หน่วยกิต</span></div><div class="category-progress"><span style="width:${percent}%"></span></div></div>`;
  }).join("");
}

function renderUnmatched() {
  const requiredCodes = new Set(courseGroups.flatMap((group) => coursesFor(group).map(([code]) => code)));
  const records = state.records.filter(({ code }) => !requiredCodes.has(code));
  const unique = new Map();
  records.forEach((record) => {
    const key = `${record.term}:${record.code}`;
    if (!unique.has(key)) unique.set(key, record);
  });
  const options = categoryOptions.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
  $("#unmatched-count").textContent = `${unique.size} รายการ`;
  $("#unmatched-body").innerHTML = unique.size ? [...unique.values()].map((record) => {
    const categoryId = state.categories.get(record.code) ?? "";
    return `<tr><td>${escapeHtml(record.code)}</td><td class="course-name">${escapeHtml(record.name)}</td><td>${escapeHtml(termName(record.term))}</td><td><span class="grade-pill ${gradeClass(record.grade)}">${escapeHtml(record.grade)}</span></td><td class="credit-cell">${record.credits}</td><td><select data-course-code="${escapeHtml(record.code)}" aria-label="จัดหมวด ${escapeHtml(record.name)}">${options.replace(`value="${categoryId}"`, `value="${categoryId}" selected`)}</select></td></tr>`;
  }).join("") : '<tr><td colspan="6" class="empty-state">ไม่พบรายวิชาที่ยังไม่จัดหมวด</td></tr>';

  $("#unmatched-body").querySelectorAll("select").forEach((select) => {
    select.addEventListener("change", (event) => {
      const { courseCode } = event.currentTarget.dataset;
      if (event.currentTarget.value) state.categories.set(courseCode, event.currentTarget.value);
      else state.categories.delete(courseCode);
      render();
    });
  });
}

function displayGroups() {
  const requiredCodes = new Set(courseGroups.flatMap((group) => coursesFor(group).map(([code]) => code)));
  return courseGroups.map((group) => {
    if (!group.assignmentGroup) return group;
    const assigned = new Map();
    state.records.filter(({ code }) => (
      state.categories.get(code) === group.category && !requiredCodes.has(code)
    )).forEach((record) => {
      const current = assigned.get(record.code);
      if (!current) {
        assigned.set(record.code, record);
        return;
      }
      const currentIndex = terms.findIndex(([term]) => term === current.term);
      const recordIndex = terms.findIndex(([term]) => term === record.term);
      if (recordIndex >= currentIndex) assigned.set(record.code, record);
    });
    return { ...group, courses: [...assigned.values()].map(({ code, name, credits }) => [code, name, credits, ""]) };
  }).filter((group) => !group.assignmentGroup || group.courses.length);
}

function updatePaymentAndWatermarkUI() {
  const isPaid = state.paymentStatus === "paid";
  const isPending = state.paymentStatus === "pending";

  // 1. ลายน้ำบนตารางเช็ครายวิชา
  const watermark = $("#watermark-overlay");
  watermark.hidden = isPaid;

  // 2. แถบแจ้งเตือนด้านบน
  const banner = $("#payment-status-banner");
  const bannerIcon = $("#banner-icon");
  const bannerTitle = $("#banner-title");
  const bannerDesc = $("#banner-desc");
  const bannerBtn = $("#banner-action-btn");
  const docLockStatus = $("#doc-lock-status");
  const sidebarBadge = $("#sidebar-pay-badge");

  banner.classList.remove("unpaid", "pending", "paid");
  docLockStatus.classList.remove("status-unpaid", "status-pending", "status-paid");
  sidebarBadge.classList.remove("paid");

  if (isPaid) {
    banner.classList.add("paid");
    bannerIcon.textContent = "✅";
    bannerTitle.textContent = "ชำระเงินและได้รับการอนุมัติจาก Admin เรียบร้อยแล้ว — ลายน้ำถูกนำออกแล้ว";
    bannerDesc.textContent = "คุณสามารถกดปุ่ม 'สั่งพิมพ์ / Save PDF' เพื่อพิมพ์ตารางเช็ครายวิชาหลักสูตร-65 ได้ทันที";
    bannerBtn.textContent = "🖨 สั่งพิมพ์เอกสารเลย";
    docLockStatus.textContent = "อนุมัติแล้ว (พร้อมพิมพ์)";
    docLockStatus.classList.add("status-paid");
    sidebarBadge.textContent = "อนุมัติแล้ว";
    sidebarBadge.classList.add("paid");
  } else if (isPending) {
    banner.classList.add("pending");
    bannerIcon.textContent = "⏳";
    bannerTitle.textContent = "แจ้งชำระเงินแล้ว — กำลังรอ Admin ตรวจสอบและอนุมัติ";
    bannerDesc.textContent = "เมื่อ Admin กดอนุมัติ ลายน้ำจะหายไปอัตโนมัติ (สามารถกดสลับไปมุมมอง Admin ด้านบนเพื่ออนุมัติทดสอบได้)";
    bannerBtn.textContent = "ไปหน้า Admin เพื่ออนุมัติ →";
    docLockStatus.textContent = "รอ Admin อนุมัติ (ติดลายน้ำ)";
    docLockStatus.classList.add("status-pending");
    sidebarBadge.textContent = "รออนุมัติ";
  } else {
    banner.classList.add("unpaid");
    bannerIcon.textContent = "🔒";
    bannerTitle.textContent = "โหมดตัวอย่างเอกสาร (ติดลายน้ำ) — ยังไม่สามารถสั่งพิมพ์ได้";
    bannerDesc.textContent = "กรุณาสแกนชำระค่าบริการ 29 บาท และรอ Admin อนุมัติ เพื่อลบลายน้ำและปลดล็อกปุ่มพิมพ์เอกสาร";
    bannerBtn.textContent = "สแกนชำระเงินทันที →";
    docLockStatus.textContent = "ติดลายน้ำ (ยังไม่จ่าย)";
    docLockStatus.classList.add("status-unpaid");
    sidebarBadge.textContent = "ยังไม่จ่าย";
  }

  // 3. สถานะปุ่มพิมพ์
  const printBtns = [$("#print-button"), $("#table-print-btn")];
  printBtns.forEach((btn) => {
    if (isPaid) {
      btn.classList.remove("is-locked");
      btn.innerHTML = "🖨 สั่งพิมพ์ / Save PDF";
    } else {
      btn.classList.add("is-locked");
      btn.innerHTML = "🔒 สั่งพิมพ์ (ติดลายน้ำ)";
    }
  });

  renderAdminTable();
}

function renderAdminTable() {
  const tbody = $("#admin-payment-tbody");
  const pendingItems = state.paymentQueue.filter((item) => item.status === "pending");
  const approvedItems = state.paymentQueue.filter((item) => item.status === "approved");

  $("#admin-pending-count").textContent = pendingItems.length;
  $("#admin-approved-count").textContent = approvedItems.length;

  const adminBadge = $("#sidebar-admin-badge");
  if (pendingItems.length > 0) {
    adminBadge.hidden = false;
    adminBadge.textContent = pendingItems.length;
  } else {
    adminBadge.hidden = true;
  }

  const sessionStatusMap = {
    unpaid: "ยังไม่ชำระเงิน",
    pending: "รอตรวจสอบสลิป",
    paid: "อนุมัติแล้ว (ปลดล็อก)",
  };
  $("#admin-current-session-status").textContent = sessionStatusMap[state.paymentStatus];

  tbody.innerHTML = state.paymentQueue.map((item) => {
    const statusHtml = item.status === "approved"
      ? '<span class="status-badge approved">✓ อนุมัติแล้ว</span>'
      : item.status === "rejected"
        ? '<span class="status-badge rejected">✕ ปฏิเสธ</span>'
        : '<span class="status-badge pending">⏳ รอแอดมินอนุมัติ</span>';

    const actionsHtml = item.status === "pending"
      ? `<div class="admin-btn-group">
          <button class="btn-approve" data-action="approve" data-id="${item.id}">✓ อนุมัติการชำระเงิน</button>
          <button class="btn-reject" data-action="reject" data-id="${item.id}">ปฏิเสธ</button>
         </div>`
      : `<span style="color:#8c9790; font-size:9px;">ดำเนินการเรียบร้อย</span>`;

    return `<tr>
      <td><strong>${escapeHtml(item.id)}</strong></td>
      <td><strong>${escapeHtml(item.studentName)}</strong><br><small style="color:#8b968e;">รหัส ${escapeHtml(item.studentId)}</small></td>
      <td>${escapeHtml(item.fileName)}</td>
      <td><strong>${escapeHtml(item.amount)}</strong><br><small style="color:#2f7958;">📎 ${escapeHtml(item.slipInfo)}</small></td>
      <td>${statusHtml}</td>
      <td>${actionsHtml}</td>
    </tr>`;
  }).join("");

  tbody.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const { action, id } = e.currentTarget.dataset;
      const target = state.paymentQueue.find((x) => x.id === id);
      if (!target) return;

      if (action === "approve") {
        target.status = "approved";
        if (target.isCurrentSession) {
          state.paymentStatus = "paid";
        }
      } else if (action === "reject") {
        target.status = "rejected";
        if (target.isCurrentSession) {
          state.paymentStatus = "unpaid";
        }
      }
      updatePaymentAndWatermarkUI();
    });
  });
}

function render() {
  const query = $("#course-search").value;
  const filteredGroup = $("#group-filter").value;
  const groups = displayGroups().filter((group) => !filteredGroup || group.id === filteredGroup);
  const html = [];
  let currentChapter = "";
  let currentParentGroup = "";
  groups.forEach((group) => {
    const table = renderCourseTable(group, query);
    if (!table) return;
    if (group.chapter.id !== currentChapter) {
      const requirement = group.chapter.minimum ? `ไม่น้อยกว่า ${group.chapter.minimum} หน่วยกิต` : "";
      html.push(`<div class="chapter-heading"><strong>${escapeHtml(group.chapter.title)}</strong><span>${requirement}</span></div>`);
      currentChapter = group.chapter.id;
      currentParentGroup = "";
    }
    if (group.parentGroup && group.parentGroup.id !== currentParentGroup) {
      html.push(`<div class="subchapter-heading"><strong>${escapeHtml(group.parentGroup.title)}</strong><span>ไม่น้อยกว่า ${group.parentGroup.minimum} หน่วยกิต</span></div>`);
      currentParentGroup = group.parentGroup.id;
    } else if (!group.parentGroup) currentParentGroup = "";
    html.push(table);
  });
  $("#curriculum-tables").innerHTML = html.join("") || '<div class="empty-state">ไม่พบรายวิชาที่ตรงกับคำค้นหา</div>';

  const totalCourses = groups.reduce((sum, group) => sum + coursesFor(group).length, 0);
  const visibleCourses = $("#curriculum-tables").querySelectorAll("tbody tr.course-row").length;
  $("#result-count").textContent = `${visibleCourses} / ${totalCourses} วิชา`;

  const mandatory = getConfirmedCredits("mandatory");
  $("#mandatory-progress").textContent = mandatory;
  $("#in-progress-count").textContent = state.records.filter(({ grade }) => grade === "N").length;

  const transcriptCredits = state.transcriptCredits;
  $("#transcript-credits").textContent = transcriptCredits ?? "—";
  $("#credit-progress").style.width = `${transcriptCredits === null ? 0 : Math.min(100, (transcriptCredits / 124) * 100)}%`;
  $("#progress-label").textContent = transcriptCredits === null
    ? "ไม่พบยอดสะสมใน PDF"
    : `${Math.round((transcriptCredits / 124) * 100)}% ของเกณฑ์ขั้นต่ำ`;

  $("#gpax-value").textContent = state.gpax;
  $("#student-fullname").textContent = state.studentName;
  $("#student-meta").textContent = `รหัสนิสิต ${state.studentId} · วิทยาการคอมพิวเตอร์`;

  renderCategorySummary();
  renderUnmatched();
  updatePaymentAndWatermarkUI();
}

function initializeFilters() {
  $("#group-filter").innerHTML += courseGroups.map(({ id, name }) => `<option value="${id}">${name}</option>`).join("");
  $("#course-search").addEventListener("input", render);
  $("#group-filter").addEventListener("change", render);
}

// ฟังก์ชันอ่านไฟล์ Transcript PDF
function parseTranscriptText(text) {
  const records = [];
  let term = "";
  const headingRegex = /(First|Second)\s+Semester\s+(20\d{2})/gi;
  const headings = [...text.matchAll(headingRegex)];
  const courseRegex = /(?:^|\s)(\d{8})\s+(.{2,100}?)\s+([A-F][+-]?|W|N)\s+\(?(\d{1,2})\)?(?=\s|$)/g;
  let match;
  while ((match = courseRegex.exec(text))) {
    const preceding = headings.filter((heading) => heading.index < match.index).pop();
    if (preceding) term = `${preceding[2]}-${preceding[1].toLowerCase() === "first" ? "1" : "2"}`;
    if (!term) continue;
    records.push({
      term,
      code: match[1],
      name: match[2].replace(/\s+/g, " ").trim(),
      grade: match[3],
      credits: Number(match[4]),
    });
  }
  return records;
}

function parseTranscriptCredits(text) {
  const summaries = [...text.matchAll(/cum\.\s*G\.P\.A\.\s*=\s*(\d+(?:\.\d+)?)?\s*Credit\s*=\s*(\d+)/gi)];
  if (!summaries.length) return { credits: null, gpax: "—" };
  const last = summaries[summaries.length - 1];
  return {
    gpax: last[1] || "—",
    credits: Number(last[2]),
  };
}

function parseStudentInfo(text) {
  const idMatch = text.match(/Student\s*No\s*(\d{10})/i);
  const nameMatch = text.match(/Name\s+(Miss|Mr\.?|Mrs\.?)\s+([A-Za-z]+\s+[A-Za-z]+)/i);
  return {
    studentId: idMatch ? idMatch[1] : state.studentId,
    studentName: nameMatch ? nameMatch[2] : state.studentName,
  };
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) throw new Error("ตัวอ่าน PDF ยังโหลดไม่เสร็จ กรุณารอสักครู่แล้วลองใหม่");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str).join(" "));
  }
  return pages.join(" ");
}

async function processFile(file, feedback = $("#upload-feedback")) {
  feedback.classList.remove("error");
  feedback.textContent = `กำลังอ่านข้อมูลจาก ${file.name}…`;

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    feedback.classList.add("error");
    feedback.textContent = "กรุณาเลือกไฟล์นามสกุล .pdf เท่านั้น";
    return;
  }

  try {
    const text = await extractPdfText(file);
    const parsed = parseTranscriptText(text);
    const unique = new Map(parsed.map((record) => [`${record.term}:${record.code}`, record]));

    if (!unique.size) {
      feedback.classList.add("error");
      feedback.textContent = "ไม่พบข้อมูลรายวิชาใน PDF (อาจเป็นไฟล์ภาพสแกน) กรุณาลองใช้ Transcript PDF ที่มีข้อความ";
      return;
    }

    const summary = parseTranscriptCredits(text);
    const info = parseStudentInfo(text);

    state.records = [...unique.values()];
    state.transcriptCredits = summary.credits;
    state.gpax = summary.gpax;
    state.studentId = info.studentId;
    state.studentName = info.studentName;
    state.latestImport = file.name;
    state.hasTranscript = true;

    $("#import-status").textContent = `นำเข้าสำเร็จ: ${file.name} (${unique.size} รายวิชา)`;
    feedback.textContent = `✓ อ่านข้อมูลสำเร็จ ${unique.size} รายวิชา! สร้างตารางเช็คหลักสูตร-65 เรียบร้อยแล้ว`;
    updateStudentScreen();
    render();

    setTimeout(() => {
      const dialog = $("#upload-dialog");
      if (dialog.open) dialog.close();
    }, 900);
  } catch (error) {
    feedback.classList.add("error");
    feedback.textContent = error instanceof Error ? error.message : "อ่านไฟล์ไม่สำเร็จ กรุณาลองใหม่";
  }
}

function setupUpload() {
  const dialog = $("#upload-dialog");
  $("#upload-open").addEventListener("click", () => dialog.showModal());

  document.querySelectorAll('input[type="file"][data-kind="transcript"], #quick-pdf-input, #onboarding-pdf-input').forEach((input) => {
    input.addEventListener("change", async (event) => {
      const currentInput = event.currentTarget;
      const file = currentInput.files?.[0];
      if (file) {
        const feedback = currentInput.id === "onboarding-pdf-input"
          ? $("#onboarding-upload-feedback")
          : $("#upload-feedback");
        await processFile(file, feedback);
      }
      currentInput.value = "";
    });
  });

  // Drag & drop ทั้งใน Modal และแถบอัปโหลดด่วน
  [
    { el: $("#drop-area"), openModal: false, feedback: $("#upload-feedback") },
    { el: $("#quick-drop-area"), openModal: true, feedback: $("#upload-feedback") },
    { el: $("#transcript-upload-screen"), openModal: false, feedback: $("#onboarding-upload-feedback") },
  ].forEach(({ el, openModal, feedback }) => {
    ["dragenter", "dragover"].forEach((ev) => el.addEventListener(ev, (e) => {
      e.preventDefault();
      el.classList.add("drag-over");
    }));
    ["dragleave", "drop"].forEach((ev) => el.addEventListener(ev, (e) => {
      e.preventDefault();
      el.classList.remove("drag-over");
    }));
    el.addEventListener("drop", async (e) => {
      const file = e.dataTransfer.files[0];
      if (file) {
        if (openModal) dialog.showModal();
        await processFile(file, feedback);
      }
    });
  });
}

function setupPaymentAndPrint() {
  const paymentDialog = $("#payment-dialog");
  const lockedDialog = $("#locked-print-dialog");
  const printPreviewDialog = $("#print-preview-dialog");
  const slipInput = $("#slip-file-input");

  const openPrintPreview = () => {
    $("#print-preview-student-name").textContent = state.studentName;
    $("#print-preview-student-id").textContent = state.studentId;
    $("#print-preview-tables").replaceChildren(
      ...Array.from($("#curriculum-tables").children, (child) => child.cloneNode(true)),
    );
    printPreviewDialog.showModal();
  };

  $("#close-print-preview").addEventListener("click", () => printPreviewDialog.close());
  $("#preview-print-button").addEventListener("click", () => window.print());

  slipInput.addEventListener("change", () => {
    const file = slipInput.files?.[0];
    $("#slip-filename").textContent = file ? `แนบไฟล์สลิปแล้ว: ${file.name}` : "ยังไม่ได้เลือกไฟล์สลิป";
  });

  const openPayment = () => paymentDialog.showModal();
  $("#open-payment-modal").addEventListener("click", openPayment);
  $("#nav-payment-btn").addEventListener("click", openPayment);

  $("#banner-action-btn").addEventListener("click", () => {
    if (state.paymentStatus === "paid") {
      openPrintPreview();
    } else if (state.paymentStatus === "pending") {
      switchView("admin");
    } else {
      openPayment();
    }
  });

  // กดยืนยันโอนเงิน -> ส่งเข้าคิวรอ Admin อนุมัติ
  $("#submit-payment-btn").addEventListener("click", () => {
    const slipName = slipInput.files?.[0]?.name || "slip_promptpay_auto.jpg";
    state.paymentStatus = "pending";

    // ลบรายการเก่าของ session นี้ถ้ามี แล้วเพิ่มรายการใหม่
    state.paymentQueue = state.paymentQueue.filter((item) => !item.isCurrentSession);
    state.paymentQueue.unshift({
      id: "PAY-2569003",
      studentId: state.studentId,
      studentName: state.studentName,
      fileName: state.latestImport,
      amount: "29.00 ฿",
      slipInfo: slipName,
      status: "pending",
      isCurrentSession: true,
    });

    paymentDialog.close();
    updatePaymentAndWatermarkUI();
  });

  // จัดการการกดปุ่มสั่งพิมพ์
  const handlePrintClick = () => {
    if (state.paymentStatus === "paid") {
      openPrintPreview();
    } else {
      $("#locked-reason-text").textContent = state.paymentStatus === "pending"
        ? "รอ Admin อนุมัติการชำระเงิน"
        : "ยังไม่ชำระเงิน";
      lockedDialog.showModal();
    }
  };

  $("#print-button").addEventListener("click", handlePrintClick);
  $("#table-print-btn").addEventListener("click", handlePrintClick);

  $("#locked-go-pay-btn").addEventListener("click", () => {
    lockedDialog.close();
    openPayment();
  });

  $("#locked-go-admin-btn").addEventListener("click", () => {
    lockedDialog.close();
    switchView("admin");
  });
}

function setupAutoCategorize() {
  $("#auto-categorize-btn").addEventListener("click", () => {
    const requiredCodes = new Set(courseGroups.flatMap((group) => coursesFor(group).map(([code]) => code)));
    state.records.forEach(({ code }) => {
      if (requiredCodes.has(code) || state.categories.has(code)) return;
      // วิชาศึกษาทั่วไป มก. (01999, 02999, 01355, 01361, 01175, 01371, 01387, 03751)
      if (/^(01999|02999|01355|01361|01175|01371|01387|03751)/.test(code)) {
        state.categories.set(code, "general");
      } else if (code.startsWith("01418")) {
        state.categories.set(code, "elective");
      } else {
        state.categories.set(code, "free");
      }
    });
    render();
  });
}

function setupExport() {
  $("#export-button").addEventListener("click", () => {
    const header = ["หมวดวิชา", "รหัสวิชา", "ชื่อวิชา", "หน่วยกิต", ...terms.map(([, label]) => label), "ระดับคะแนน"];
    const rows = [header];
    displayGroups().forEach((group) => coursesFor(group).forEach(([code, name, credits, suffix]) => {
        const records = recordsFor(code);
        rows.push([
          group.name, displayCode([code, name, credits, suffix]), name, credits,
          ...terms.map(([term]) => records.filter((record) => record.term === term).map((record) => record.grade).join(" / ")),
          records.reduce((current, record) => {
            if (!current) return record;
            const currentIndex = terms.findIndex(([term]) => term === current.term);
            const recordIndex = terms.findIndex(([term]) => term === record.term);
            return recordIndex >= currentIndex ? record : current;
          }, null)?.grade ?? "",
        ]);
      }));
    const csv = `﻿${rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join
    ("")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ตรวจสอบหลักสูตร-65-วิทยาการคอมพิวเตอร์.csv";
    link.click();
    URL.revokeObjectURL(url);
  });
}

function switchView(role) {
  const isAdmin = role === "admin";
  $("#student-view").hidden = isAdmin;
  $("#admin-view").hidden = !isAdmin;
  if (!isAdmin) updateStudentScreen();

  $("#switch-student-view").classList.toggle("active", !isAdmin);
  $("#switch-admin-view").classList.toggle("active", isAdmin);
  $("#nav-admin-btn").classList.toggle("active", isAdmin);

  $("#topbar-title").textContent = isAdmin ? "ระบบจัดการและอนุมัติการชำระเงิน (Admin)" : "ตรวจสอบรายวิชาหลักสูตร-65";
  $("#sidebar-avatar").textContent = isAdmin ? "A" : "P";
  $("#sidebar-user-name").textContent = isAdmin ? "Administrator" : state.studentName;
  $("#sidebar-user-role").textContent = isAdmin ? "ผู้ดูแลระบบ" : `นิสิต · ${state.studentId}`;
  window.scrollTo(0, 0);
}

function updateStudentScreen() {
  $("#transcript-upload-screen").hidden = state.hasTranscript;
  $("#student-dashboard").hidden = !state.hasTranscript;
}

function setupLoginAndNavigation() {
  const loginScreen = $("#login-screen");
  const appShell = $("#app-shell");

  const enterApp = (role) => {
    loginScreen.hidden = true;
    appShell.hidden = false;
    switchView(role);
  };

  $("#login-student-btn").addEventListener("click", () => enterApp("student"));
  $("#login-admin-btn").addEventListener("click", () => enterApp("admin"));

  $("#switch-student-view").addEventListener("click", () => switchView("student"));
  $("#switch-admin-view").addEventListener("click", () => switchView("admin"));
  $("#nav-admin-btn").addEventListener("click", () => switchView("admin"));
  $("#back-to-student-btn").addEventListener("click", () => switchView("student"));

  document.querySelectorAll('.side-nav a[data-view="student"]').forEach((link) => {
    link.addEventListener("click", () => switchView("student"));
  });

  $("#logout-button").addEventListener("click", () => {
    appShell.hidden = true;
    loginScreen.hidden = false;
    window.scrollTo(0, 0);
  });

  $("#help-button").addEventListener("click", () => $("#help-dialog").showModal());
}

setupLoginAndNavigation();
initializeFilters();
setupUpload();
setupPaymentAndPrint();
setupAutoCategorize();
setupExport();
render();
