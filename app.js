/* Tripsplit — trip expense splitter with per-expense split modes */

const STORE_KEY = "tripsplit.v1";
const MODES = ["equal", "exact", "shares", "percent"];
const UNIT = { equal: "", exact: "₹", shares: "×", percent: "%" };
const MODE_COUNT = { equal: "Split equally", exact: "Exact amounts", shares: "By shares", percent: "By percentage" };

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const fmt = (cents) => money.format(cents / 100);
const round2 = (n) => Math.round(n * 100) / 100;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const els = {
  memberForm: document.getElementById("memberForm"),
  memberInput: document.getElementById("memberInput"),
  memberList: document.getElementById("memberList"),
  memberCount: document.getElementById("memberCount"),
  memberHint: document.getElementById("memberHint"),
  expenseCard: document.getElementById("expenseCard"),
  expenseCardTitle: document.getElementById("expenseCardTitle"),
  expenseModeBadge: document.getElementById("expenseModeBadge"),
  expenseForm: document.getElementById("expenseForm"),
  expenseName: document.getElementById("expenseName"),
  expenseAmount: document.getElementById("expenseAmount"),
  expensePayer: document.getElementById("expensePayer"),
  expenseHint: document.getElementById("expenseHint"),
  expenseSubmit: document.getElementById("expenseSubmit"),
  cancelEdit: document.getElementById("cancelEdit"),
  splitModes: document.getElementById("splitModes"),
  participants: document.getElementById("participants"),
  allocHint: document.getElementById("allocHint"),
  expenseList: document.getElementById("expenseList"),
  listCount: document.getElementById("listCount"),
  splitCount: document.getElementById("splitCount"),
  totalValue: document.getElementById("totalValue"),
  eachLine: document.getElementById("eachLine"),
  splitBody: document.getElementById("splitBody"),
  resetBtn: document.getElementById("resetBtn"),
};

let state = load();
let editingId = null;
let draft = { mode: "equal", rows: new Map() };

/* Storage ---------------------------------------------------------- */
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { members: [], expenses: [] };

    const data = JSON.parse(raw);
    const members = Array.isArray(data.members)
      ? data.members
          .filter((m) => m && typeof m.id === "string" && typeof m.name === "string")
          .map((m) => ({ id: m.id, name: m.name }))
      : [];
    const ids = new Set(members.map((m) => m.id));

    const expenses = Array.isArray(data.expenses)
      ? data.expenses
          .filter((e) => e && typeof e.label === "string" && Number.isFinite(e.cents) && ids.has(e.payerId))
          .map((e) => normalizeSplit(e, ids))
      : [];

    return { members, expenses };
  } catch {
    return { members: [], expenses: [] };
  }
}

function normalizeSplit(expense, ids) {
  const split = expense.split && typeof expense.split === "object" ? expense.split : null;
  const mode = split && MODES.includes(split.mode) ? split.mode : "equal";
  const source = split && split.parts && typeof split.parts === "object" ? split.parts : {};

  const parts = {};
  for (const id of ids) {
    if (!Object.prototype.hasOwnProperty.call(source, id)) continue;
    const value = Number(source[id]);
    if (Number.isFinite(value) && value >= 0) parts[id] = value;
  }

  const base = { id: expense.id, label: expense.label, cents: expense.cents, payerId: expense.payerId };

  if (!Object.keys(parts).length) {
    for (const id of ids) parts[id] = 1;
    return { ...base, split: { mode: "equal", parts } };
  }
  return { ...base, split: { mode, parts } };
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* private mode — the numbers still work for this visit */
  }
}

/* Helpers ---------------------------------------------------------- */
function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setHint(node, message) {
  node.textContent = message || "";
}

/** Split integer paise by weight, handing leftover paise to the largest fractions. */
function allocate(totalCents, weights) {
  if (!weights.length) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || totalCents <= 0) return weights.map(() => 0);

  const raw = weights.map((w) => (totalCents * w) / sum);
  const out = raw.map((v) => Math.floor(v));
  let left = totalCents - out.reduce((a, b) => a + b, 0);

  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < order.length && left > 0; k += 1, left -= 1) {
    out[order[k].i] += 1;
  }
  return out;
}

function amountCents() {
  const value = Number(String(els.expenseAmount.value).replace(",", "."));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0;
}

/* Calculation ------------------------------------------------------ */
function participantsOf(expense) {
  const parts = expense.split && expense.split.parts ? expense.split.parts : {};
  const out = [];
  for (const member of state.members) {
    if (!Object.prototype.hasOwnProperty.call(parts, member.id)) continue;
    const value = Number(parts[member.id]);
    if (Number.isFinite(value) && value >= 0) out.push({ id: member.id, value });
  }
  if (!out.length) return state.members.map((m) => ({ id: m.id, value: 1 }));
  return out;
}

function sharesFor(expense) {
  const entries = participantsOf(expense);
  const mode = expense.split && MODES.includes(expense.split.mode) ? expense.split.mode : "equal";
  if (!entries.length) return new Map();

  let cents;
  if (mode === "exact") {
    cents = entries.map((entry) => Math.round(entry.value * 100));
  } else {
    const weights = entries.map((entry) => (mode === "equal" ? 1 : entry.value));
    cents = allocate(expense.cents, weights);
  }

  const map = new Map();
  entries.forEach((entry, index) => map.set(entry.id, (map.get(entry.id) || 0) + cents[index]));
  return map;
}

function compute() {
  const memberCount = state.members.length;
  const total = state.expenses.reduce((sum, e) => sum + e.cents, 0);

  const paidBy = new Map(state.members.map((m) => [m.id, 0]));
  const shareBy = new Map(state.members.map((m) => [m.id, 0]));

  for (const expense of state.expenses) {
    if (paidBy.has(expense.payerId)) {
      paidBy.set(expense.payerId, paidBy.get(expense.payerId) + expense.cents);
    }
    for (const [id, cents] of sharesFor(expense)) {
      if (shareBy.has(id)) shareBy.set(id, shareBy.get(id) + cents);
    }
  }

  const rows = state.members.map((member) => {
    const paid = paidBy.get(member.id) || 0;
    const share = shareBy.get(member.id) || 0;
    return { id: member.id, name: member.name, paid, share, balance: paid - share };
  });

  return { memberCount, total, rows };
}

function settlements(rows) {
  const debtors = rows
    .filter((r) => r.balance < 0)
    .map((r) => ({ name: r.name, owed: -r.balance }))
    .sort((a, b) => b.owed - a.owed);

  const creditors = rows
    .filter((r) => r.balance > 0)
    .map((r) => ({ name: r.name, due: r.balance }))
    .sort((a, b) => b.due - a.due);

  const transfers = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].owed, creditors[j].due);
    if (amount > 0) transfers.push({ from: debtors[i].name, to: creditors[j].name, cents: amount });
    debtors[i].owed -= amount;
    creditors[j].due -= amount;
    if (debtors[i].owed === 0) i += 1;
    if (creditors[j].due === 0) j += 1;
  }
  return transfers;
}

/* Draft (the expense form in progress) ----------------------------- */
function defaultValue(mode) {
  return mode === "equal" || mode === "shares" ? 1 : 0;
}

function evenRows(mode, ids) {
  const rows = new Map();
  if (!ids.length) return rows;

  if (mode === "exact") {
    const cents = allocate(amountCents(), ids.map(() => 1));
    ids.forEach((id, i) => rows.set(id, { on: true, value: round2(cents[i] / 100) }));
  } else if (mode === "percent") {
    const per = round2(100 / ids.length);
    let assigned = 0;
    ids.forEach((id, i) => {
      const value = i === ids.length - 1 ? round2(100 - assigned) : per;
      assigned += value;
      rows.set(id, { on: true, value });
    });
  } else {
    for (const id of ids) rows.set(id, { on: true, value: 1 });
  }
  return rows;
}

function syncDraftWithMembers() {
  for (const member of state.members) {
    if (draft.rows.has(member.id)) continue;
    // A new person joins the split being typed, but not an old expense being edited.
    draft.rows.set(member.id, { on: !editingId, value: defaultValue(draft.mode) });
  }
}

function setMode(mode) {
  if (mode === draft.mode) return;
  const onIds = [...draft.rows.entries()].filter(([, row]) => row.on).map(([id]) => id);
  const ids = onIds.length ? onIds : state.members.map((m) => m.id);
  const keep = evenRows(mode, ids);

  const next = new Map();
  for (const member of state.members) {
    next.set(member.id, keep.get(member.id) || { on: false, value: defaultValue(mode) });
  }
  draft.mode = mode;
  draft.rows = next;
  syncModeButtons();
  renderParticipants();
  updateAlloc();
}

function syncModeButtons() {
  for (const button of els.splitModes.querySelectorAll(".seg")) {
    const active = button.dataset.mode === draft.mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  }
  els.expenseModeBadge.textContent = MODE_COUNT[draft.mode];
}

function resetForm() {
  editingId = null;
  els.expenseName.value = "";
  els.expenseAmount.value = "";
  els.expenseCardTitle.textContent = "Add an expense";
  els.expenseSubmit.textContent = "Add expense";
  els.cancelEdit.hidden = true;
  setHint(els.expenseHint, "");
  draft.mode = "equal";
  draft.rows = evenRows("equal", state.members.map((m) => m.id));
  syncModeButtons();
  renderParticipants();
  updateAlloc();
}

function startEdit(expense) {
  editingId = expense.id;
  els.expenseName.value = expense.label === "Expense" ? "" : expense.label;
  els.expenseAmount.value = String(expense.cents / 100);
  els.expenseCardTitle.textContent = "Edit expense";
  els.expenseSubmit.textContent = "Save changes";
  els.cancelEdit.hidden = false;
  setHint(els.expenseHint, "");

  const mode = expense.split && MODES.includes(expense.split.mode) ? expense.split.mode : "equal";
  const parts = expense.split && expense.split.parts ? expense.split.parts : {};
  const hasParts = Object.keys(parts).length > 0;

  draft.mode = mode;
  draft.rows = new Map();
  for (const member of state.members) {
    const included = hasParts ? Object.prototype.hasOwnProperty.call(parts, member.id) : true;
    const raw = Number(parts[member.id]);
    draft.rows.set(member.id, {
      on: included,
      value: included && Number.isFinite(raw) ? raw : defaultValue(mode),
    });
  }

  els.expensePayer.value = expense.payerId;
  syncModeButtons();
  renderParticipants();
  updateAlloc();
  renderExpenses();
  els.expenseCard.scrollIntoView({ behavior: "smooth", block: "center" });
  els.expenseName.focus({ preventScroll: true });
}

/* Rendering -------------------------------------------------------- */
function render() {
  syncDraftWithMembers();
  renderMembers();
  renderPayerOptions();
  renderParticipants();
  updateAlloc();
  renderExpenses();
  renderSummary();
  save();
}

function renderMembers() {
  els.memberCount.textContent = plural(state.members.length, "person", "people");
  els.memberList.replaceChildren();

  for (const member of state.members) {
    const chip = el("span", "chip");
    chip.append(el("span", null, member.name));

    const remove = el("button", "remove", "×");
    remove.type = "button";
    remove.title = `Remove ${member.name}`;
    remove.setAttribute("aria-label", `Remove ${member.name}`);
    remove.addEventListener("click", () => removeMember(member.id));
    chip.append(remove);

    els.memberList.append(chip);
  }
}

function renderPayerOptions() {
  const previous = els.expensePayer.value;
  els.expensePayer.replaceChildren();

  if (!state.members.length) {
    const option = el("option", null, "Add people first");
    option.value = "";
    els.expensePayer.append(option);
    els.expensePayer.disabled = true;
    return;
  }

  els.expensePayer.disabled = false;
  for (const member of state.members) {
    const option = el("option", null, member.name);
    option.value = member.id;
    els.expensePayer.append(option);
  }
  if (state.members.some((m) => m.id === previous)) els.expensePayer.value = previous;
}

function renderParticipants() {
  els.participants.replaceChildren();

  if (!state.members.length) {
    els.participants.append(
      el("p", "empty-note", "Add the people on the trip, then choose who shares this expense.")
    );
    return;
  }

  const unit = UNIT[draft.mode];

  for (const member of state.members) {
    const row = draft.rows.get(member.id) || { on: false, value: defaultValue(draft.mode) };
    const line = el("label", "participant");
    line.classList.toggle("is-off", !row.on);
    line.classList.toggle("is-plain", draft.mode === "equal");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = row.on;
    checkbox.setAttribute("aria-label", `Include ${member.name} in this expense`);
    checkbox.addEventListener("change", () => {
      row.on = checkbox.checked;
      line.classList.toggle("is-off", !row.on);
      valueInput.disabled = !row.on;
      updateAlloc();
    });

    const name = el("span", "pname", member.name);

    const valueInput = document.createElement("input");
    valueInput.type = "number";
    valueInput.className = "pval";
    valueInput.min = "0";
    valueInput.step = draft.mode === "exact" ? "0.01" : "1";
    valueInput.value = String(row.value);
    valueInput.disabled = !row.on;
    valueInput.setAttribute("aria-label", `${member.name}'s ${draft.mode === "exact" ? "amount" : draft.mode}`);
    valueInput.addEventListener("input", () => {
      const value = Number(valueInput.value);
      row.value = Number.isFinite(value) && value >= 0 ? value : 0;
      updateAlloc();
    });

    const unitLabel = el("span", "unit", unit);

    line.append(checkbox, name, valueInput, unitLabel);
    els.participants.append(line);
  }
}

function updateAlloc() {
  const mode = draft.mode;
  const on = [...draft.rows.entries()].filter(([, row]) => row.on);
  const total = amountCents();
  const hint = els.allocHint;
  hint.classList.remove("warn");

  if (!on.length) {
    hint.textContent = "Pick at least one person to share this expense.";
    hint.classList.add("warn");
    return;
  }

  if (mode === "equal") {
    const cents = allocate(total, on.map(() => 1));
    hint.textContent =
      total > 0
        ? `${plural(on.length, "person", "people")} · ${fmt(cents[0])} each`
        : `${plural(on.length, "person", "people")} share this equally.`;
    return;
  }

  if (mode === "exact") {
    const assigned = on.reduce((sum, [, row]) => sum + Math.round((Number(row.value) || 0) * 100), 0);
    const diff = total - assigned;
    if (total === 0) {
      hint.textContent = "Enter the amount, then type each person's share.";
    } else if (diff === 0) {
      hint.textContent = `All of ${fmt(total)} assigned.`;
    } else if (diff > 0) {
      hint.textContent = `${fmt(diff)} left to assign.`;
      hint.classList.add("warn");
    } else {
      hint.textContent = `${fmt(-diff)} over the total.`;
      hint.classList.add("warn");
    }
    return;
  }

  if (mode === "shares") {
    const shares = on.reduce((sum, [, row]) => sum + (Number(row.value) || 0), 0);
    if (shares <= 0) {
      hint.textContent = "Give at least one person a share above zero.";
      hint.classList.add("warn");
      return;
    }
    const cents = allocate(total, on.map(([, row]) => Number(row.value) || 0));
    const first = cents[Math.max(0, cents.findIndex((c) => c > 0))];
    hint.textContent =
      total > 0
        ? `${round2(shares)} shares in total · one share is ${fmt(first)}`
        : `${round2(shares)} shares in total.`;
    return;
  }

  const sum = round2(on.reduce((acc, [, row]) => acc + (Number(row.value) || 0), 0));
  if (Math.abs(sum - 100) < 0.005) {
    hint.textContent = "100% assigned.";
  } else {
    hint.textContent =
      sum < 100 ? `${round2(100 - sum)}% left to assign.` : `${round2(sum - 100)}% over 100%.`;
    hint.classList.add("warn");
  }
}

function splitSummary(expense) {
  const parts = expense.split && expense.split.parts ? expense.split.parts : {};
  const ids = new Set(state.members.map((m) => m.id));
  const count = Object.keys(parts).filter((id) => ids.has(id)).length || ids.size;
  const mode = expense.split && expense.split.mode;

  if (mode === "exact") return "custom amounts";
  if (mode === "shares") return "split by shares";
  if (mode === "percent") return "split by percentage";
  return count >= ids.size ? `split ${count} ways` : `${count} of ${ids.size} people`;
}

function renderExpenses() {
  els.listCount.textContent = plural(state.expenses.length, "expense", "expenses");
  els.expenseList.replaceChildren();

  const names = new Map(state.members.map((m) => [m.id, m.name]));

  for (const expense of state.expenses) {
    const row = el("div", "expense");
    row.classList.toggle("is-editing", expense.id === editingId);

    const detail = el("div");
    detail.append(el("span", "name", expense.label));
    detail.append(
      el(
        "span",
        "who",
        `Paid by ${names.get(expense.payerId) || "someone"} · ${splitSummary(expense)}`
      )
    );

    const edit = el("button", "rowbtn edit", "✎");
    edit.type = "button";
    edit.title = `Edit ${expense.label}`;
    edit.setAttribute("aria-label", `Edit expense ${expense.label}`);
    edit.addEventListener("click", () => startEdit(expense));

    const del = el("button", "rowbtn del", "×");
    del.type = "button";
    del.title = `Delete ${expense.label}`;
    del.setAttribute("aria-label", `Delete expense ${expense.label}`);
    del.addEventListener("click", () => {
      state.expenses = state.expenses.filter((e) => e.id !== expense.id);
      if (editingId === expense.id) resetForm();
      render();
    });

    row.append(detail, el("span", "amt", fmt(expense.cents)), edit, del);
    els.expenseList.append(row);
  }
}

function renderSummary() {
  const { memberCount, total, rows } = compute();

  els.totalValue.textContent = fmt(total);
  els.resetBtn.hidden = !(memberCount || state.expenses.length);
  els.splitCount.textContent = memberCount ? plural(memberCount, "person", "people") : "";
  els.splitBody.replaceChildren();

  if (!memberCount) {
    els.eachLine.textContent = "";
    els.splitBody.append(
      el("p", "empty-note", "Add the people on the trip, then log what each of them paid.")
    );
    return;
  }

  els.eachLine.textContent =
    total === 0
      ? "Nothing spent yet — the split appears as soon as you add an expense."
      : `Average ${fmt(Math.round(total / memberCount))} per person across ${plural(
          memberCount,
          "person",
          "people"
        )}.`;

  const list = el("ul", "balances");
  for (const row of rows) {
    const item = el("li");
    item.append(el("span", null, row.name));
    item.append(el("span", "paid", `paid ${fmt(row.paid)} · share ${fmt(row.share)}`));

    const bal = el("span", "bal");
    if (row.balance > 0) {
      bal.classList.add("pos");
      bal.textContent = `gets ${fmt(row.balance)}`;
    } else if (row.balance < 0) {
      bal.classList.add("neg");
      bal.textContent = `owes ${fmt(-row.balance)}`;
    } else {
      bal.classList.add("zero");
      bal.textContent = "settled";
    }
    item.append(bal);
    list.append(item);
  }
  els.splitBody.append(list);

  const settleBox = el("div", "settle");
  settleBox.append(el("h3", null, "Who pays whom"));
  const transfers = settlements(rows);

  if (total === 0) {
    settleBox.append(el("p", "empty-note", "Nothing to settle yet."));
  } else if (!transfers.length) {
    settleBox.append(el("p", "done", "All square — nobody owes anything."));
  } else {
    const ul = el("ul");
    for (const transfer of transfers) {
      const item = el("li");
      item.append(el("span", null, transfer.from));
      item.append(el("span", "pays", "pays"));
      item.append(el("span", null, transfer.to));
      item.append(el("span", "amount", fmt(transfer.cents)));
      ul.append(item);
    }
    settleBox.append(ul);
  }
  els.splitBody.append(settleBox);
}

/* Events ----------------------------------------------------------- */
els.memberForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.memberInput.value.trim().replace(/\s+/g, " ");

  if (!name) {
    setHint(els.memberHint, "Enter a name to add someone.");
    return;
  }
  if (state.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    setHint(els.memberHint, `${name} is already on the trip.`);
    return;
  }

  state.members.push({ id: uid(), name });
  els.memberInput.value = "";
  setHint(els.memberHint, "");
  render();
  els.memberInput.focus();
});

function removeMember(id) {
  if (state.expenses.some((e) => e.payerId === id)) {
    setHint(els.memberHint, "Delete their expenses first, then they can leave the trip.");
    return;
  }
  state.members = state.members.filter((m) => m.id !== id);
  draft.rows.delete(id);
  setHint(els.memberHint, "");
  render();
}

els.splitModes.addEventListener("click", (event) => {
  const button = event.target.closest(".seg");
  if (button) setMode(button.dataset.mode);
});

els.expenseAmount.addEventListener("input", updateAlloc);

els.cancelEdit.addEventListener("click", () => {
  resetForm();
  renderExpenses();
});

els.expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!state.members.length) {
    setHint(els.expenseHint, "Add at least one person to the trip first.");
    return;
  }

  const amount = Number(String(els.expenseAmount.value).replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) {
    setHint(els.expenseHint, "Enter an amount greater than zero.");
    els.expenseAmount.focus();
    return;
  }
  const cents = Math.round(amount * 100);

  const payerId = els.expensePayer.value;
  if (!payerId) {
    setHint(els.expenseHint, "Choose who paid for this.");
    return;
  }

  const participants = [...draft.rows.entries()].filter(([, row]) => row.on);
  if (!participants.length) {
    setHint(els.expenseHint, "Pick at least one person to share this expense.");
    return;
  }

  if (draft.mode === "exact") {
    const assigned = participants.reduce(
      (sum, [, row]) => sum + Math.round((Number(row.value) || 0) * 100),
      0
    );
    if (assigned !== cents) {
      setHint(
        els.expenseHint,
        `Those amounts add up to ${fmt(assigned)}, but the expense is ${fmt(cents)}.`
      );
      return;
    }
  }

  if (draft.mode === "percent") {
    const sum = participants.reduce((acc, [, row]) => acc + (Number(row.value) || 0), 0);
    if (Math.abs(sum - 100) > 0.005) {
      setHint(els.expenseHint, `Percentages add up to ${round2(sum)}% — they need to total 100%.`);
      return;
    }
  }

  if (draft.mode === "shares") {
    const shares = participants.reduce((acc, [, row]) => acc + (Number(row.value) || 0), 0);
    if (shares <= 0) {
      setHint(els.expenseHint, "Give at least one person a share above zero.");
      return;
    }
  }

  const parts = {};
  for (const [id, row] of participants) {
    parts[id] = draft.mode === "equal" ? 1 : Number(row.value) || 0;
  }

  const record = {
    id: editingId || uid(),
    label: (els.expenseName.value.trim() || "Expense").slice(0, 80),
    cents,
    payerId,
    split: { mode: draft.mode, parts },
  };

  if (editingId) {
    const index = state.expenses.findIndex((e) => e.id === editingId);
    if (index >= 0) state.expenses[index] = record;
    else state.expenses.unshift(record);
  } else {
    state.expenses.unshift(record);
  }

  resetForm();
  render();
  els.expenseName.focus();
});

els.resetBtn.addEventListener("click", () => {
  const sure = window.confirm("Clear this trip and start again? All expenses will be removed.");
  if (!sure) return;
  state = { members: [], expenses: [] };
  setHint(els.memberHint, "");
  resetForm();
  render();
});

resetForm();
render();
