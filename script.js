// --- State Management ---
let currentUser = null;
let currentTransactionType = 'income';
let db = {
    users: [],
    transactions: [],
    goals: [],
    budgets: []
};

// --- Configuration (Strictly following instructions) ---
const CATEGORIES = {
    income: ["Salary", "Loan", "Bonus", "Other Income"],
    expense: {
        "Living Essentials": ["Feeding", "Utilities", "Apartment"],
        "Personal Items": ["Clothing", "Footwear", "Personal Care"],
        "Home Setup": ["Furniture", "Racks", "Tools"],
        "Financial Obligations": ["Loans", "Insurance", "Taxes"],
        "Giving": ["Charity", "Society"]
    },
    investment: ["Stocks", "Crypto", "Real Estate", "Business", "Bonds"]
};

const CURRENCIES = [
    { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
    { code: 'USD', symbol: '$', name: 'US Dollar' },
    { code: 'EUR', symbol: '€', name: 'Euro' },
    { code: 'GBP', symbol: '£', name: 'British Pound' },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
    { code: 'GHS', symbol: '₵', name: 'Ghanaian Cedi' },
    { code: 'ZAR', symbol: 'R', name: 'South African Rand' },
    { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling' },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
    { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' }
];

let currentCurrency = CURRENCIES[0]; // Default NGN

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    initTheme();
    initCurrency(); // Init Currency
    checkSession();
    initBudgetFilter(); // Initialize filter
    document.getElementById('t-date').valueAsDate = new Date();
    setType('income');
});

// --- Budget Filter Logic ---
function initBudgetFilter() {
    const select = document.getElementById('budget-month-filter');
    if (!select) return;

    const now = new Date();
    const options = [];

    // Generate last 12 months
    for (let i = 0; i < 12; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const value = `${d.getFullYear()}-${d.getMonth()}`;
        const label = d.toLocaleDateString('default', { month: 'long', year: 'numeric' });
        options.push({ value, label });
    }

    select.innerHTML = options.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
}

// --- Auth Logic ---
// --- Auth Logic ---
function toggleAuthMode() {
    document.getElementById('auth-flipper').classList.toggle('flip');
}

// Login Form
document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-pass').value;

    const user = db.users.find(u => u.email === email && u.pass === pass);
    user ? loginUser(user) : alert("Invalid credentials");
});

// Signup Form
document.getElementById('signup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const pass = document.getElementById('signup-pass').value;

    if (db.users.find(u => u.email === email)) { alert("User exists!"); return; }
    const newUser = { name, email, pass, color: getRandomColor() };
    db.users.push(newUser);
    saveData();
    loginUser(newUser);
});

function loginUser(user) {
    currentUser = user;
    localStorage.setItem('mv_currentUser', JSON.stringify(user));
    document.getElementById('auth-container').classList.remove('active');
    document.getElementById('app-container').classList.add('active');
    document.getElementById('user-greeting').innerText = `Welcome back, ${user.name}`;
    refreshApp();
}

function checkSession() {
    const storedUser = localStorage.getItem('mv_currentUser');
    if (storedUser) loginUser(JSON.parse(storedUser));
}

function logout() {
    if (confirm("Are you sure you want to sign out?")) {
        localStorage.removeItem('mv_currentUser');
        location.reload();
    }
}

// --- Data Handling ---
function loadData() {
    const stored = localStorage.getItem('mv_db');
    if (stored) {
        db = JSON.parse(stored);
        if (!db.budgets) db.budgets = []; // Migration for old data
    }
}
function saveData() {
    localStorage.setItem('mv_db', JSON.stringify(db));
}

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('mv_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('mv_theme', newTheme);
    updateThemeIcon(newTheme);
    refreshApp(); // Refresh to update chart colors
}

function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-icon').querySelector('i');
    if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}



// --- Currency Management ---
function initCurrency() {
    const saved = localStorage.getItem('mv_currency');
    if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure symbol exists (migration safety)
        const found = CURRENCIES.find(c => c.code === parsed.code);
        currentCurrency = found || CURRENCIES[0];
    }

    const sel = document.getElementById('currency-selector');
    if (sel) {
        sel.innerHTML = CURRENCIES.map(c => `<option value="${c.code}" ${c.code === currentCurrency.code ? 'selected' : ''}>${c.code} (${c.symbol})</option>`).join('');
    }
}

function changeCurrency() {
    const code = document.getElementById('currency-selector').value;
    currentCurrency = CURRENCIES.find(c => c.code === code);
    localStorage.setItem('mv_currency', JSON.stringify(currentCurrency));
    refreshApp();
}

function formatCurrency(amount) {
    return `${currentCurrency.symbol}${parseFloat(amount).toLocaleString()}`;
}

// --- Main App Logic ---
function refreshApp() {
    renderDashboard();
    renderGoals();
    renderBudget();
}

function renderDashboard() {
    const viewType = document.getElementById('dashboard-toggle').value;
    const list = document.getElementById('transaction-list');
    list.innerHTML = '';

    let totalIncome = 0, totalExpense = 0, totalInvest = 0, totalSavings = 0;

    // 1. Filter Transactions
    let filteredTransactions = [];
    if (viewType === 'personal') {
        filteredTransactions = db.transactions.filter(t => t.userEmail === currentUser.email);
    } else {
        filteredTransactions = db.transactions.filter(t => t.isGroup === true);
    }

    // 1b. Filter by Period
    const period = document.getElementById('period-filter').value;
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();

    if (period === 'this-month') {
        filteredTransactions = filteredTransactions.filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
        });
    } else if (period === 'last-month') {
        const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
        const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;
        filteredTransactions = filteredTransactions.filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === lastMonth && d.getFullYear() === lastMonthYear;
        });
    }

    // 1c. Search Filter
    const searchQuery = document.getElementById('search-transactions')?.value.toLowerCase() || '';
    if (searchQuery) {
        filteredTransactions = filteredTransactions.filter(t =>
            (t.desc && t.desc.toLowerCase().includes(searchQuery)) ||
            (t.category && t.category.toLowerCase().includes(searchQuery))
        );
    }

    // Sort Descending Date
    filteredTransactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    // 2. Calculate Totals from Transactions
    filteredTransactions.forEach(t => {
        const val = parseFloat(t.amount);
        if (t.type === 'income') totalIncome += val;
        if (t.type === 'expense') totalExpense += val;
        if (t.type === 'investment') totalInvest += val;
        if (t.type === 'savings') totalSavings += val; // Savings come from Goal Contributions -> Transactions

        // Render List Item
        const div = document.createElement('div');
        div.className = 'transaction-item';
        div.innerHTML = `
            <div class="t-info">
                <h5>${t.desc || t.category}</h5>
                <span>${t.category}</span>
                ${viewType === 'group' ? `<small style="color:${getUserColor(t.userEmail)}">• ${t.userName}</small>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:15px;">
                <div class="t-amount ${t.type === 'income' ? 'income-txt' : (t.type === 'expense' ? 'expense-txt' : 'text-yellow')}">
                    ${t.type === 'expense' ? '-' : '+'}${t.type === 'investment' ? '' : ''}${formatCurrency(val)}
                </div>
                <div class="t-actions">
                    <i class="fa-solid fa-pen-to-square action-btn edit-btn" onclick="editTransaction(${t.id})"></i>
                    <i class="fa-solid fa-trash action-btn delete-btn" onclick="deleteTransaction(${t.id})"></i>
                </div>
            </div>
        `;
        list.appendChild(div);
    });

    // Update Cards
    document.getElementById('disp-income').innerText = formatCurrency(totalIncome);
    document.getElementById('disp-expense').innerText = formatCurrency(totalExpense);
    document.getElementById('disp-savings').innerText = formatCurrency(totalSavings);
    document.getElementById('disp-investment').innerText = formatCurrency(totalInvest);

    updateCharts(filteredTransactions);
}

// --- Charts ---
let cashChartInstance = null;
let expenseChartInstance = null;
let currentChartType = 'bar';

function setChartType(type) {
    currentChartType = type;
    document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`.toggle-btn[onclick="setChartType('${type}')"]`).classList.add('active');
    refreshApp();
}

function updateCharts(data) {
    const ctxCash = document.getElementById('cashFlowChart').getContext('2d');
    const ctxExp = document.getElementById('expenseChart').getContext('2d');

    let income = 0, expense = 0, savings = 0, invest = 0;
    let categories = {};

    data.forEach(t => {
        const val = parseFloat(t.amount);
        if (t.type === 'income') income += val;
        if (t.type === 'expense') {
            expense += val;
            categories[t.category] = (categories[t.category] || 0) + val;
        }
        if (t.type === 'savings') savings += val;
        if (t.type === 'investment') invest += val;
    });

    if (cashChartInstance) cashChartInstance.destroy();
    if (expenseChartInstance) expenseChartInstance.destroy();

    cashChartInstance = new Chart(ctxCash, {
        type: 'doughnut',
        data: {
            labels: ['Expense', 'Income', 'Savings', 'Invest'],
            datasets: [{
                data: [expense, income, savings, invest],
                backgroundColor: ['#ff5252', '#00C853', '#ffca28', '#2979ff'],
                borderWidth: 0
            }]
        },
        options: {
            cutout: '70%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()
                    }
                }
            }
        }
    });

    expenseChartInstance = new Chart(ctxExp, {
        type: currentChartType,
        data: {
            labels: Object.keys(categories),
            datasets: [{
                label: 'Spent',
                data: Object.values(categories),
                backgroundColor: currentChartType === 'bar' ? '#ef4444' : 'rgba(239, 68, 68, 0.2)',
                borderColor: '#ef4444',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                borderRadius: 8
            }]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--border-color').trim() },
                    ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() }
                }
            },
            plugins: {
                legend: {
                    labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim() }
                }
            }
        }
    });
}

// --- Transaction Modal Logic ---
function setType(type) {
    currentTransactionType = type;
    document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`.type-btn[data-type="${type}"]`).classList.add('active');

    const catSelect = document.getElementById('t-category');
    catSelect.innerHTML = '';

    const cats = CATEGORIES[type];

    if (Array.isArray(cats)) {
        // Simple List (Income/Invest)
        cats.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c; opt.innerText = c;
            catSelect.appendChild(opt);
        });
    } else {
        // Grouped List (Expenses)
        for (const [groupName, items] of Object.entries(cats)) {
            const group = document.createElement('optgroup');
            group.label = groupName;
            items.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c; opt.innerText = c;
                group.appendChild(opt);
            });
            catSelect.appendChild(group);
        }
    }
}

function openModal() {
    document.getElementById('transaction-modal').classList.add('active');
    // Reset form
    document.getElementById('transaction-form').reset();
    document.getElementById('t-id').value = '';
    document.getElementById('t-date').valueAsDate = new Date();
    setType('income');
    document.querySelector('.modal-header h3').innerText = 'Add New Entry';
    document.querySelector('#transaction-form button[type="submit"]').innerText = 'Add Transaction';
}
function closeModal() { document.getElementById('transaction-modal').classList.remove('active'); }

function editTransaction(id) {
    const t = db.transactions.find(x => x.id === id);
    if (!t) return;

    openModal();
    document.querySelector('.modal-header h3').innerText = 'Edit Entry';
    document.querySelector('#transaction-form button[type="submit"]').innerText = 'Update Transaction';

    document.getElementById('t-id').value = t.id;
    document.getElementById('t-amount').value = t.amount;
    document.getElementById('t-date').value = t.date;
    document.getElementById('t-desc').value = t.desc;
    document.getElementById('t-isgroup').checked = t.isGroup;

    setType(t.type);
    document.getElementById('t-category').value = t.category;
}

function deleteTransaction(id) {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    db.transactions = db.transactions.filter(t => t.id !== id);
    saveData();
    refreshApp();
}

document.getElementById('transaction-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('t-id').value;
    const amount = document.getElementById('t-amount').value;
    const date = document.getElementById('t-date').value;
    const category = document.getElementById('t-category').value;
    const desc = document.getElementById('t-desc').value;
    const isGroup = document.getElementById('t-isgroup').checked;

    if (id) {
        // Update existing
        const index = db.transactions.findIndex(t => t.id == id);
        if (index !== -1) {
            db.transactions[index] = {
                ...db.transactions[index],
                amount, date, category, desc, isGroup, type: currentTransactionType
            };
            saveData();
            refreshApp();
        }
    } else {
        // Add new
        addTransaction({
            amount, date, category, desc, isGroup,
            type: currentTransactionType
        });
    }

    closeModal();
});

// Search Listener
document.getElementById('search-transactions')?.addEventListener('input', () => {
    refreshApp();
});

function addTransaction(data) {
    const newTrans = {
        id: Date.now(),
        amount: data.amount,
        date: data.date,
        category: data.category,
        desc: data.desc,
        isGroup: data.isGroup,
        type: data.type,
        userEmail: currentUser.email,
        userName: currentUser.name
    };
    db.transactions.push(newTrans);
    saveData();
    refreshApp();
}

// --- Goals & Contribution Logic ---
function openGoalModal() {
    document.getElementById('goal-modal').classList.add('active');
    toggleJointInput();
}
function closeGoalModal() { document.getElementById('goal-modal').classList.remove('active'); }

function toggleJointInput() {
    const isJoint = document.getElementById('g-isjoint').checked;
    document.getElementById('joint-input-box').style.display = isJoint ? 'block' : 'none';
}

// Create Goal
document.getElementById('goal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('g-name').value;
    const target = document.getElementById('g-target').value;
    const isJoint = document.getElementById('g-isjoint').checked;
    let participants = ["Me"];

    if (isJoint) {
        const rawNames = document.getElementById('g-partners').value;
        const others = rawNames.split(',').map(n => n.trim()).filter(n => n !== "");
        participants = participants.concat(others);
    }

    db.goals.push({
        id: Date.now(),
        name, target: parseFloat(target),
        contributions: [],
        creator: currentUser.email,
        isJoint, participants
    });
    saveData();
    closeGoalModal();
    refreshApp();
});

// Render Goals
function renderGoals() {
    const viewType = document.getElementById('dashboard-toggle').value;
    const container = document.getElementById('goals-list-container');
    container.innerHTML = '';

    let filteredGoals = (viewType === 'personal')
        ? db.goals.filter(g => g.creator === currentUser.email && !g.isJoint)
        : db.goals.filter(g => g.isJoint === true);

    if (filteredGoals.length === 0) container.innerHTML = '<p style="text-align:center;color:#999;">No goals found.</p>';

    filteredGoals.forEach(goal => {
        const currentTotal = goal.contributions.reduce((sum, c) => sum + parseFloat(c.amount), 0);
        const percent = Math.min(100, Math.round((currentTotal / goal.target) * 100));

        // Group Contribution Breakdown
        let breakdown = "";
        if (goal.isJoint) {
            const map = {};
            goal.contributions.forEach(c => map[c.who] = (map[c.who] || 0) + parseFloat(c.amount));
            breakdown = `<div style="font-size:0.75rem;color:#555;margin-top:5px;">${Object.keys(map).map(k => `${k}: ₦${map[k].toLocaleString()}`).join(' | ')}</div>`;
        }

        const div = document.createElement('div');
        div.className = 'goal-card';
        div.innerHTML = `
            <div class="goal-header">
                <strong>${goal.name} ${goal.isJoint ? '<i class="fa-solid fa-users text-blue"></i>' : ''}</strong>
                <div style="display:flex;gap:5px;">
                    <button class="btn-green-outline" style="font-size:0.8rem;padding:4px 10px;border-color:var(--danger);color:var(--danger);" onclick="openWithdrawModal(${goal.id})"><i class="fa-solid fa-minus"></i></button>
                    <button class="btn-green-outline" style="font-size:0.8rem;padding:4px 10px;" onclick="openContributeModal(${goal.id})"><i class="fa-solid fa-plus"></i></button>
                </div>
            </div>
            <small>₦${currentTotal.toLocaleString()} / ₦${goal.target.toLocaleString()}</small>
            <div class="progress-bar"><div class="progress-fill" style="width:${percent}%"></div></div>
            <div style="display:flex;justify-content:space-between;">${breakdown} <span style="margin-left:auto;font-size:0.8rem;">${percent}%</span></div>
        `;
        container.appendChild(div);
    });
}

// Contribute Modal
function openContributeModal(goalId) {
    const goal = db.goals.find(g => g.id === goalId);
    if (!goal) return;
    document.getElementById('c-goal-id').value = goal.id;
    document.getElementById('c-goal-title').innerText = `Add to: ${goal.name}`;

    const sel = document.getElementById('c-contributor');
    sel.innerHTML = '';
    goal.participants.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p; opt.innerText = p;
        sel.appendChild(opt);
    });

    document.getElementById('contribute-modal').classList.add('active');
}

function closeContributeModal() { document.getElementById('contribute-modal').classList.remove('active'); }

document.getElementById('contribute-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const goalId = parseInt(document.getElementById('c-goal-id').value);
    const amount = document.getElementById('c-amount').value;
    const who = document.getElementById('c-contributor').value;

    const goal = db.goals.find(g => g.id === goalId);
    if (goal) {
        goal.contributions.push({ who, amount: parseFloat(amount), date: new Date().toISOString() });
        saveData();

        // ALSO create a transaction record so it shows in Dashboard Activity/Charts
        addTransaction({
            amount,
            date: new Date().toISOString().split('T')[0],
            category: "Goal Contribution",
            desc: `Saved for ${goal.name} (${who})`,
            isGroup: goal.isJoint,
            type: 'savings'
        });

        closeContributeModal();
    }
});

// Withdraw Modal
function openWithdrawModal(goalId) {
    const goal = db.goals.find(g => g.id === goalId);
    if (!goal) return;
    document.getElementById('w-goal-id').value = goal.id;
    document.getElementById('w-goal-title').innerText = `Withdraw from: ${goal.name}`;

    const currentTotal = goal.contributions.reduce((sum, c) => sum + parseFloat(c.amount), 0);
    document.getElementById('w-current-balance').innerText = `₦${currentTotal.toLocaleString()}`;
    document.getElementById('w-current-balance').dataset.val = currentTotal;

    document.getElementById('withdraw-modal').classList.add('active');
}

function closeWithdrawModal() { document.getElementById('withdraw-modal').classList.remove('active'); }

document.getElementById('withdraw-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const goalId = parseInt(document.getElementById('w-goal-id').value);
    const amount = parseFloat(document.getElementById('w-amount').value);
    const max = parseFloat(document.getElementById('w-current-balance').dataset.val);

    if (amount > max) {
        alert("Insufficient funds in this goal!");
        return;
    }

    const goal = db.goals.find(g => g.id === goalId);
    if (goal) {
        // Negative contribution represents withdrawal
        goal.contributions.push({ who: "Me", amount: -amount, date: new Date().toISOString() });
        saveData();

        // Transaction Record
        addTransaction({
            amount,
            date: new Date().toISOString().split('T')[0],
            category: "Goal Withdrawal",
            desc: `Withdrew from ${goal.name}`,
            isGroup: goal.isJoint,
            type: 'income' // Money comes back to pocket
        });

        closeWithdrawModal();
        refreshApp();
    }
});

// --- Budget Logic ---
let budgetChartInstance = null;

function renderBudget() {
    const container = document.getElementById('budget-list');
    container.innerHTML = '';

    // Get Filter Value
    const filterVal = document.getElementById('budget-month-filter').value;
    let targetMonth, targetYear;

    if (filterVal) {
        const [y, m] = filterVal.split('-');
        targetYear = parseInt(y);
        targetMonth = parseInt(m);
    } else {
        const now = new Date();
        targetMonth = now.getMonth();
        targetYear = now.getFullYear();
    }

    // 1. Calculate Spending per Category for Target Month
    const spending = {};
    db.transactions.forEach(t => {
        if (t.type === 'expense' && t.userEmail === currentUser.email) {
            const d = new Date(t.date);
            if (d.getMonth() === targetMonth && d.getFullYear() === targetYear) {
                spending[t.category] = (spending[t.category] || 0) + parseFloat(t.amount);
            }
        }
    });

    // 2. Render Budget Items
    let totalBudget = 0;
    let totalSpent = 0;

    const userBudgets = db.budgets.filter(b => b.userEmail === currentUser.email);
    const healthPanel = document.getElementById('budget-health-summary');

    if (userBudgets.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding: 40px 20px; background: var(--bg-secondary); border-radius: 20px; border: 1px dashed var(--border-color);">
                <div style="font-size: 3rem; color: var(--text-muted); margin-bottom: 15px;"><i class="fa-solid fa-clipboard-list"></i></div>
                <h4 style="margin-bottom: 10px;">No Budgets Set Yet</h4>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">Take control of your finances by setting spending limits for different categories.</p>
                <button class="btn-primary" onclick="openBudgetModal()">Create First Budget</button>
            </div>
        `;
        healthPanel.style.display = 'none';
    } else {
        healthPanel.style.display = 'block';
    }

    userBudgets.forEach(b => {
        const spent = spending[b.category] || 0;
        const percent = Math.min(100, Math.round((spent / b.limit) * 100));
        totalBudget += b.limit;
        totalSpent += spent;
        const remaining = b.limit - spent;

        let statusClass = 'safe';
        if (percent >= 80) statusClass = 'warning';
        if (percent >= 100) statusClass = 'danger';

        // Icon mapping (simple)
        let iconClass = 'fa-wallet';
        if (b.category.includes('Food') || b.category.includes('Feeding')) iconClass = 'fa-utensils';
        else if (b.category.includes('Transport') || b.category.includes('Car')) iconClass = 'fa-car';
        else if (b.category.includes('Home') || b.category.includes('Rent')) iconClass = 'fa-house';
        else if (b.category.includes('Utility') || b.category.includes('Bill')) iconClass = 'fa-bolt';

        const div = document.createElement('div');
        div.className = 'budget-item';
        div.innerHTML = `
            <div class="budget-header">
                <div class="budget-info">
                    <div class="budget-icon"><i class="fa-solid ${iconClass}"></i></div>
                    <span class="budget-name">${b.category}</span>
                </div>
                <div class="budget-actions">
                    <button class="btn-deduct" onclick="openExpenseModalForCategory('${b.category}')" title="Add Expense">
                        <i class="fa-solid fa-minus"></i>
                    </button>
                    <span style="font-weight:600; font-size:0.9rem;">${percent}%</span>
                </div>
            </div>
            <div class="progress-bar">
                <div class="progress-fill ${statusClass}" style="width:${percent}%"></div>
            </div>
            <div class="budget-stats">
                <span>Spent: <span class="budget-amount">${formatCurrency(spent)}</span></span>
                <span>Limit: <span class="budget-amount">${formatCurrency(b.limit)}</span></span>
                <span>Left: <span class="budget-amount" style="color:${remaining < 0 ? 'var(--danger)' : 'var(--accent-primary)'}">${formatCurrency(remaining)}</span></span>
            </div>
        `;
        container.appendChild(div);
    });

    // 3. Update Cards & Health
    document.getElementById('budget-total').innerText = formatCurrency(totalBudget);
    document.getElementById('budget-spent').innerText = formatCurrency(totalSpent);
    document.getElementById('budget-remaining').innerText = formatCurrency(totalBudget - totalSpent);

    // Health Logic
    if (userBudgets.length > 0) {
        const totalPercent = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
        const healthIcon = document.getElementById('health-icon');
        const healthTitle = document.getElementById('health-title');
        const healthDesc = document.getElementById('health-desc');

        if (totalPercent >= 100) {
            healthPanel.style.background = 'rgba(239, 68, 68, 0.1)';
            healthPanel.style.border = '1px solid var(--danger)';
            healthIcon.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-red"></i>';
            healthTitle.innerText = 'Budget Exceeded';
            healthTitle.style.color = 'var(--danger)';
            healthDesc.innerText = "You've spent more than your total budget for this month. Try to cut back on non-essentials.";
        } else if (totalPercent >= 80) {
            healthPanel.style.background = 'rgba(245, 158, 11, 0.1)';
            healthPanel.style.border = '1px solid var(--warning)';
            healthIcon.innerHTML = '<i class="fa-solid fa-circle-exclamation text-yellow"></i>';
            healthTitle.innerText = 'Approaching Limit';
            healthTitle.style.color = 'var(--warning)';
            healthDesc.innerText = "You're getting close to your total budget limit. Keep an eye on your spending.";
        } else {
            healthPanel.style.background = 'rgba(16, 185, 129, 0.1)';
            healthPanel.style.border = '1px solid var(--accent-primary)';
            healthIcon.innerHTML = '<i class="fa-solid fa-circle-check text-green"></i>';
            healthTitle.innerText = 'On Track';
            healthTitle.style.color = 'var(--accent-primary)';
            healthDesc.innerText = "Great job! You are well within your budget for this month.";
        }
    }

    // 4. Update Chart
    const ctx = document.getElementById('budgetChart').getContext('2d');
    if (budgetChartInstance) budgetChartInstance.destroy();

    budgetChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Total Budget', 'Total Spent'],
            datasets: [{
                label: 'Amount (₦)',
                data: [totalBudget, totalSpent],
                backgroundColor: ['#3b82f6', totalSpent > totalBudget ? '#ef4444' : '#10b981'],
                borderRadius: 8
            }]
        },
        options: {
            scales: {
                y: { beginAtZero: true, grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--border-color').trim() } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

function openExpenseModalForCategory(category) {
    openModal();
    setType('expense');

    // Wait for DOM update
    setTimeout(() => {
        const catSelect = document.getElementById('t-category');
        catSelect.value = category;

        // If exact match not found (e.g. it's in a group), try to find it
        if (catSelect.value !== category) {
            // Logic to find option if needed, but usually value setting works if option exists
            // If category is custom or not in list, we might need to add it dynamically or handle error
            // For now, assuming budget categories come from the same list
        }
    }, 50);
}

function openBudgetModal() {
    document.getElementById('budget-modal').classList.add('active');
    const sel = document.getElementById('b-category');
    sel.innerHTML = '';

    // Populate categories
    for (const [groupName, items] of Object.entries(CATEGORIES.expense)) {
        const group = document.createElement('optgroup');
        group.label = groupName;
        items.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c; opt.innerText = c;
            group.appendChild(opt);
        });
        sel.appendChild(group);
    }
}

function closeBudgetModal() { document.getElementById('budget-modal').classList.remove('active'); }

document.getElementById('budget-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const category = document.getElementById('b-category').value;
    const amount = parseFloat(document.getElementById('b-amount').value);

    // Check if exists
    const existingIdx = db.budgets.findIndex(b => b.userEmail === currentUser.email && b.category === category);
    if (existingIdx !== -1) {
        db.budgets[existingIdx].limit = amount;
    } else {
        db.budgets.push({
            id: Date.now(),
            userEmail: currentUser.email,
            category,
            limit: amount
        });
    }

    saveData();
    closeBudgetModal();
    refreshApp();
});

// --- Tax Calculator Logic ---
let taxConfig = {
    bands: [
        { limit: 800000, rate: 0 },
        { limit: 2200000, rate: 15 },
        { limit: 9000000, rate: 18 },
        { limit: 13000000, rate: 21 },
        { limit: 25000000, rate: 23 },
        { limit: Infinity, rate: 25 }
    ]
};

function toggleTaxConfig() {
    const panel = document.getElementById('tax-config-panel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    if (panel.style.display === 'block') renderTaxConfig();
}

function renderTaxConfig() {
    const container = document.getElementById('tax-bands-container');
    container.innerHTML = '';

    taxConfig.bands.forEach((band, index) => {
        const div = document.createElement('div');
        div.style.cssText = "display:flex; gap:10px; margin-bottom:10px; align-items:center;";
        div.innerHTML = `
            <span>Band ${index + 1} Limit:</span>
            <input type="number" class="band-limit" value="${band.limit === Infinity ? -1 : band.limit}" style="width:120px; padding:8px; border-radius:8px; border:1px solid var(--border-color);">
            <span>Rate (%):</span>
            <input type="number" class="band-rate" value="${band.rate}" style="width:60px; padding:8px; border-radius:8px; border:1px solid var(--border-color);">
        `;
        container.appendChild(div);
    });

    const note = document.createElement('small');
    note.innerText = "Note: Use -1 for Infinity (Top Band)";
    container.appendChild(note);
}

function saveTaxConfig() {
    const limits = document.querySelectorAll('.band-limit');
    const rates = document.querySelectorAll('.band-rate');

    const newBands = [];
    limits.forEach((lim, i) => {
        let limitVal = parseFloat(lim.value);
        if (limitVal === -1) limitVal = Infinity;
        newBands.push({
            limit: limitVal,
            rate: parseFloat(rates[i].value)
        });
    });

    taxConfig.bands = newBands;
    alert("Tax configuration saved!");
    calculateTax();
    toggleTaxConfig();
}

function calculateTax() {
    const gross = parseFloat(document.getElementById('tax-gross').value) || 0;
    const bht = parseFloat(document.getElementById('tax-bht').value) || 0;
    const rent = parseFloat(document.getElementById('tax-rent').value) || 0;
    const insurance = parseFloat(document.getElementById('tax-insurance').value) || 0;

    // Deductions
    const pension = bht * 0.08;
    const nhf = gross * 0.025;
    const rentRelief = Math.min(rent * 0.20, 500000);

    const totalDeductions = pension + nhf + rentRelief + insurance;
    const taxableIncome = Math.max(0, gross - totalDeductions);

    // Tax Calculation
    let tax = 0;
    let remainingIncome = taxableIncome;

    for (const band of taxConfig.bands) {
        if (remainingIncome <= 0) break;

        const taxableAmount = Math.min(remainingIncome, band.limit);
        tax += taxableAmount * (band.rate / 100);
        remainingIncome -= taxableAmount;
    }

    // Results
    document.getElementById('res-taxable').innerText = formatCurrency(taxableIncome);
    document.getElementById('res-annual').innerText = formatCurrency(tax);
    document.getElementById('res-monthly').innerText = formatCurrency(tax / 12);

    const effectiveRate = gross > 0 ? ((tax / gross) * 100).toFixed(1) : 0;
    document.getElementById('res-rate').innerText = `${effectiveRate}%`;
}

// --- Utilities ---
function navigate(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`view-${viewId}`).classList.add('active');

    // Highlight nav button
    const navBtn = document.querySelector(`.nav-btn[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add('active');

    refreshApp();
}

function getRandomColor() { return ['#e91e63', '#9c27b0', '#673ab7', '#3f51b5', '#2196f3'][Math.floor(Math.random() * 5)]; }
function getUserColor(email) { const u = db.users.find(x => x.email === email); return u ? u.color : '#000'; }

// --- AI Advisor Logic ---
function openAIModal() {
    document.getElementById('ai-modal').classList.add('active');
    const container = document.getElementById('ai-chat-messages');
    container.scrollTop = container.scrollHeight;
}

function closeAIModal() {
    document.getElementById('ai-modal').classList.remove('active');
}

function sendAIMessage() {
    const input = document.getElementById('ai-input');
    const message = input.value.trim();
    if (!message) return;

    appendMessage('user', message);
    input.value = '';

    // Show typing indicator
    const typingId = 'typing-' + Date.now();
    appendMessage('ai', '<i class="fa-solid fa-ellipsis fa-fade"></i>', typingId);

    // Simulate AI Response
    setTimeout(() => {
        // Remove typing indicator
        const typingElem = document.getElementById(typingId);
        if (typingElem) typingElem.remove();

        const response = getAIResponse(message);
        appendMessage('ai', response);
    }, 1500);
}

function appendMessage(sender, text, id = null) {
    const container = document.getElementById('ai-chat-messages');
    const div = document.createElement('div');
    div.className = `message ${sender}`;
    if (id) div.id = id;
    div.innerHTML = text; // Changed to innerHTML to support icons
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function getAIResponse(query) {
    const q = query.toLowerCase();

    // 1. Analyze Data
    const totalIncome = db.transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const totalExpense = db.transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const balance = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : 0;

    // Top Expense Category
    const expenseCats = {};
    db.transactions.filter(t => t.type === 'expense').forEach(t => {
        expenseCats[t.category] = (expenseCats[t.category] || 0) + parseFloat(t.amount);
    });
    let topCat = 'None';
    let topCatAmount = 0;
    for (const [cat, amount] of Object.entries(expenseCats)) {
        if (amount > topCatAmount) {
            topCat = cat;
            topCatAmount = amount;
        }
    }

    // Budget Health
    const overBudgetItems = db.budgets.filter(b => {
        const spent = expenseCats[b.category] || 0;
        return spent > b.limit;
    });

    // 2. Generate Response
    if (q.includes('hello') || q.includes('hi') || q.includes('hey')) {
        return `Hello ${currentUser ? currentUser.name.split(' ')[0] : ''}! I've analyzed your finances. You have ${formatCurrency(balance)} remaining this month. How can I help?`;
    }

    else if (q.includes('status') || q.includes('doing') || q.includes('overview') || q.includes('summary')) {
        let sentiment = "You're doing well!";
        if (savingsRate < 10) sentiment = "We need to be careful.";
        if (balance < 0) sentiment = "You are currently spending more than you earn.";

        return `${sentiment} Income: ${formatCurrency(totalIncome)} | Expenses: ${formatCurrency(totalExpense)}. You've saved ${savingsRate}% of your income so far.`;
    }

    else if (q.includes('spend') || q.includes('expense') || q.includes('cost') || q.includes('money go')) {
        let msg = `Your total expenses are ${formatCurrency(totalExpense)}.`;
        if (topCat !== 'None') {
            msg += ` Your highest spending category is <b>${topCat}</b> (${formatCurrency(topCatAmount)}).`;
        }
        return msg + " Try to cut down on non-essentials if you want to save more.";
    }

    else if (q.includes('budget')) {
        if (db.budgets.length === 0) return "You haven't set any budgets yet. Go to the Budget page to set limits for your spending.";

        if (overBudgetItems.length > 0) {
            const items = overBudgetItems.map(b => b.category).join(', ');
            return `⚠️ Alert: You have exceeded your budget for: <b>${items}</b>. Please review your spending in these areas immediately.`;
        } else {
            return "✅ Good news! You are within budget for all your tracked categories. Keep it up!";
        }
    }

    else if (q.includes('advice') || q.includes('tip') || q.includes('help')) {
        if (balance < 0) return "You are in a deficit. Prioritize paying off any high-interest debts and strictly limit discretionary spending until you are back in the green.";
        if (savingsRate < 20) return "Try to follow the 50/30/20 rule: 50% needs, 30% wants, 20% savings. Currently, your savings rate is only " + savingsRate + "%.";
        if (topCatAmount > totalIncome * 0.3) return `You are spending a large portion of your income on ${topCat}. Look for ways to reduce this specific cost.`;
        return "You are in good financial shape! Consider investing your surplus cash into a diversified portfolio for long-term growth.";
    }

    else if (q.includes('invest')) {
        return "Investing is great for long-term wealth. If you have an emergency fund (3-6 months of expenses), consider low-cost index funds or real estate opportunities.";
    }

    else {
        return "I can help with that! Ask me about your 'spending', 'budget status', 'savings', or ask for 'advice'.";
    }
}

// Add Enter key listener for AI input
document.getElementById('ai-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendAIMessage();
});