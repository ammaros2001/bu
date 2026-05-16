import { db, ref, set, push, onValue, update, remove } from './firebase-config.js';
import { get, child } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

let currentBusinessId = null;
let currentEditBusinessId = null;
let businesses = [];
let profitChart = null;
let expensesChart = null;
let statusChart = null;

// --- تسجيل الدخول ---
document.addEventListener('DOMContentLoaded', () => {
    // Initialize admin credentials in DB if they don't exist (First time setup)
    initializeAdminAccount();
    
    // Check if user is already logged in
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    if (isLoggedIn === 'true') {
        showApp();
        loadBusinesses();
        setupEventListeners();
    } else {
        showLoginPage();
        setupLoginForm();
    }
});

async function initializeAdminAccount() {
    const adminRef = ref(db, 'users/admin');
    try {
        const snapshot = await get(adminRef);
        if (!snapshot.exists()) {
            // Set default credentials if not present
            await set(adminRef, {
                username: 'mhmd',
                password: '0918654041'
            });
            console.log("Admin account initialized in database.");
        }
    } catch (e) {
        console.error("Error initializing admin account:", e);
    }
}

function setupLoginForm() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
}

async function handleLogin(e) {
    e.preventDefault();
    
    const inputUsername = document.getElementById('username').value;
    const inputPassword = document.getElementById('password').value;
    const errorElement = document.getElementById('login-error');
    const loginBtn = e.target.querySelector('button');
    
    // Clear previous error and show loading
    errorElement.textContent = '';
    loginBtn.disabled = true;
    loginBtn.textContent = 'جاري التحقق...';
    
    try {
        const adminRef = ref(db, 'users/admin');
        const snapshot = await get(adminRef);
        
        if (snapshot.exists()) {
            const adminData = snapshot.val();
            
            if (inputUsername === adminData.username && inputPassword === adminData.password) {
                // Store login state
                localStorage.setItem('isLoggedIn', 'true');
                localStorage.setItem('username', inputUsername);
                
                // Show app and load data
                showApp();
                loadBusinesses();
                setupEventListeners();
            } else {
                errorElement.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة';
                errorElement.style.display = 'block';
            }
        } else {
            errorElement.textContent = 'خطأ في النظام: لم يتم العثور على حساب المسؤول';
            errorElement.style.display = 'block';
        }
    } catch (e) {
        console.error("Login error:", e);
        errorElement.textContent = 'حدث خطأ أثناء الاتصال بقاعدة البيانات';
        errorElement.style.display = 'block';
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'تسجيل الدخول';
    }
}

function showLoginPage() {
    document.getElementById('login-page').style.display = 'flex';
    document.getElementById('app-container').classList.add('app-hidden');
}

function showApp() {
    document.getElementById('login-page').style.display = 'none';
    document.getElementById('app-container').classList.remove('app-hidden');
}

function logout() {
    if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
        localStorage.removeItem('isLoggedIn');
        localStorage.removeItem('username');
        document.getElementById('login-form').reset();
        showLoginPage();
    }
}

// Make logout available globally
window.logout = logout;

function setupEventListeners() {
    const saveBtn = document.getElementById('save-business-btn');
    const recordBtn = document.getElementById('record-sale-btn');
    const closeBtn = document.getElementById('close-business-btn');
    const saveEditBtn = document.getElementById('save-edit-btn');
    const cancelEditBtn = document.getElementById('cancel-edit-btn');

    if (saveBtn) saveBtn.addEventListener('click', saveBusiness);
    if (recordBtn) recordBtn.addEventListener('click', recordSale);
    if (closeBtn) closeBtn.addEventListener('click', closeBusiness);
    if (saveEditBtn) saveEditBtn.addEventListener('click', saveEditBusiness);
    if (cancelEditBtn) cancelEditBtn.addEventListener('click', () => {
        document.getElementById('edit-business-modal').style.display = 'none';
    });
}

// --- إدارة البزنس ---

async function saveBusiness() {
    const type = document.getElementById('business-type').value;
    const name = document.getElementById('product-name').value;
    
    if (!name) {
        alert('يرجى إدخال اسم المنتج');
        return;
    }

    let businessData = {
        type,
        name,
        status: 'active',
        createdAt: new Date().toISOString(),
        sales: [],
        totalRevenue: 0,
        totalExpenses: 0,
        adCostIqd: 0,
        adCostUsd: 0
    };

    if (type === 'local') {
        businessData.location = document.getElementById('purchase-location').value;
        businessData.date = document.getElementById('purchase-date').value;
        businessData.quantity = parseInt(document.getElementById('local-quantity').value) || 0;
        businessData.totalCost = parseFloat(document.getElementById('local-total-cost').value) || 0;
        businessData.totalExpenses = businessData.totalCost;
    } else {
        businessData.quantity = parseInt(document.getElementById('china-quantity').value) || 0;
        businessData.weight = parseFloat(document.getElementById('china-weight').value) || 0;
        businessData.priceUsd = parseFloat(document.getElementById('china-price-usd').value) || 0;
        businessData.priceIqd = parseFloat(document.getElementById('china-price-iqd').value) || 0;
        businessData.shippingUsd = parseFloat(document.getElementById('china-shipping-usd').value) || 0;
        businessData.shippingIqd = parseFloat(document.getElementById('china-shipping-iqd').value) || 0;
        businessData.orderDate = document.getElementById('china-order-date').value;
        
        businessData.totalExpenses = (businessData.priceIqd || 0) + (businessData.shippingIqd || 0);
    }

    // Handle sponsored ads from add-business form
    const isSponsored = document.getElementById('is-sponsored-add').checked;
    if (isSponsored) {
        businessData.adCostIqd = parseFloat(document.getElementById('ad-cost-iqd-add').value) || 0;
        businessData.adCostUsd = parseFloat(document.getElementById('ad-cost-usd-add').value) || 0;
        businessData.totalExpenses += businessData.adCostIqd;
    }

    try {
        const businessRef = ref(db, 'businesses');
        const newBusinessRef = push(businessRef);
        await set(newBusinessRef, businessData);
        alert('تم حفظ البزنس بنجاح');
        resetAddForm();
        window.showPage('manage-business');
    } catch (e) {
        console.error("Error adding data: ", e);
        alert('حدث خطأ أثناء الحفظ. تأكد من إعدادات Realtime Database Rules.');
    }
}

function loadBusinesses() {
    const businessRef = ref(db, 'businesses');
    onValue(businessRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
            businesses = Object.keys(data).map(key => ({ id: key, ...data[key] }));
        } else {
            businesses = [];
        }
        renderBusinessList();
        updateDashboard();
        updateArchive();
    });
}

function renderBusinessList() {
    const listContainer = document.getElementById('business-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';

    businesses.forEach(biz => {
        const card = document.createElement('div');
        card.className = 'business-card';
        card.innerHTML = `
            <span class="status ${biz.status === 'active' ? 'status-active' : 'status-closed'}">
                ${biz.status === 'active' ? 'نشط' : 'مغلق'}
            </span>
            <h3>${biz.name}</h3>
            <p>النوع: ${biz.type === 'local' ? 'محلي' : 'من الصين'}</p>
            <p>الكمية الأصلية: ${biz.quantity}</p>
            <div class="business-actions">
                <button class="btn btn-primary" onclick="openBusinessDetails('${biz.id}')">دخول</button>
                <button class="btn btn-danger" onclick="deleteBusiness('${biz.id}')">حذف</button>
            </div>
        `;
        listContainer.appendChild(card);
    });
}

window.openBusinessDetails = function(id) {
    currentBusinessId = id;
    const biz = businesses.find(b => b.id === id);
    const modal = document.getElementById('business-modal');
    const modalBody = document.getElementById('modal-body');
    
    let detailsHtml = `
        <p><strong>النوع:</strong> ${biz.type === 'local' ? 'محلي' : 'من الصين'}</p>
        <p><strong>الكمية المتبقية:</strong> ${calculateRemainingQuantity(biz)}</p>
        <p><strong>إجمالي المصروفات:</strong> ${(biz.totalExpenses || 0).toLocaleString()} دينار</p>
        <p><strong>إجمالي المبيعات:</strong> ${(biz.totalRevenue || 0).toLocaleString()} دينار</p>
    `;
    
    if (biz.status === 'closed') {
        detailsHtml += `
            <hr style="margin:10px 0; border-color:#333">
            <p><strong>صافي الربح:</strong> ${(biz.netProfit || 0).toLocaleString()} دينار</p>
            <p><strong>نسبة الربح:</strong> ${biz.profitMargin}%</p>
            <p><strong>تاريخ النهاية:</strong> ${new Date(biz.closedAt).toLocaleDateString('ar-EG')}</p>
        `;
    }

    modalBody.innerHTML = detailsHtml;
    modal.style.display = 'flex';
    
    // Reset inputs
    document.getElementById('sale-quantity').value = '';
    document.getElementById('sale-price').value = '';
}

function calculateRemainingQuantity(biz) {
    const sales = biz.sales ? (Array.isArray(biz.sales) ? biz.sales : Object.values(biz.sales)) : [];
    const sold = sales.reduce((sum, s) => sum + (s.quantity || 0), 0);
    return (biz.quantity || 0) - sold;
}

async function recordSale() {
    if (!currentBusinessId) return;
    
    const biz = businesses.find(b => b.id === currentBusinessId);
    const qty = parseInt(document.getElementById('sale-quantity').value);
    const price = parseFloat(document.getElementById('sale-price').value);
    
    if (!qty || !price) {
        alert('يرجى إدخال الكمية والسعر');
        return;
    }

    if (qty > calculateRemainingQuantity(biz)) {
        alert('الكمية المباعة أكبر من المتوفر!');
        return;
    }

    const saleRevenue = qty * price;

    const newSale = {
        quantity: qty,
        price: price,
        revenue: saleRevenue,
        date: new Date().toISOString()
    };

    const currentSales = biz.sales ? (Array.isArray(biz.sales) ? biz.sales : Object.values(biz.sales)) : [];
    const updatedSales = [...currentSales, newSale];
    const updatedRevenue = (biz.totalRevenue || 0) + saleRevenue;

    try {
        const bizRef = ref(db, `businesses/${currentBusinessId}`);
        await update(bizRef, {
            sales: updatedSales,
            totalRevenue: updatedRevenue
        });
        alert('تم تسجيل البيع بنجاح');
        openBusinessDetails(currentBusinessId);
    } catch (e) {
        console.error(e);
        alert('خطأ في التحديث');
    }
}

async function closeBusiness() {
    if (!currentBusinessId) return;
    const biz = businesses.find(b => b.id === currentBusinessId);
    
    if (biz.status === 'closed') {
        alert('البزنس مغلق بالفعل');
        return;
    }

    if (!confirm('هل أنت متأكد من إغلاق البزنس؟ سيتم حساب الأرباح النهائية.')) return;

    const netProfit = (biz.totalRevenue || 0) - (biz.totalExpenses || 0);
    const profitMargin = (biz.totalExpenses || 0) > 0 ? ((netProfit / biz.totalExpenses) * 100).toFixed(2) : 0;

    try {
        const bizRef = ref(db, `businesses/${currentBusinessId}`);
        await update(bizRef, {
            status: 'closed',
            closedAt: new Date().toISOString(),
            netProfit: netProfit,
            profitMargin: profitMargin
        });
        alert('تم إغلاق البزنس بنجاح');
        document.getElementById('business-modal').style.display = 'none';
    } catch (e) {
        console.error(e);
    }
}

window.deleteBusiness = async function(id) {
    if (!confirm('هل أنت متأكد من حذف هذا البزنس نهائياً؟')) return;
    try {
        const bizRef = ref(db, `businesses/${id}`);
        await remove(bizRef);
        alert('تم الحذف');
    } catch (e) {
        console.error(e);
    }
}

// --- تعديل البزنس ---

window.openEditBusiness = function(id) {
    currentEditBusinessId = id;
    const biz = businesses.find(b => b.id === id);
    const modal = document.getElementById('edit-business-modal');
    const modalBody = document.getElementById('edit-modal-body');
    
    let editFormHtml = '';
    
    if (biz.type === 'local') {
        editFormHtml = `
            <div class="form-group">
                <label>اسم المنتج</label>
                <input type="text" id="edit-product-name" value="${biz.name}">
            </div>
            <div class="form-group">
                <label>مكان الشراء</label>
                <input type="text" id="edit-purchase-location" value="${biz.location || ''}">
            </div>
            <div class="form-group">
                <label>تاريخ الشراء</label>
                <input type="date" id="edit-purchase-date" value="${biz.date || ''}">
            </div>
            <div class="form-group">
                <label>عدد القطع</label>
                <input type="number" id="edit-local-quantity" value="${biz.quantity || 0}">
            </div>
            <div class="form-group">
                <label>التكلفة الكلية (دينار)</label>
                <input type="number" id="edit-local-total-cost" value="${biz.totalCost || 0}">
            </div>
        `;
    } else {
        editFormHtml = `
            <div class="form-group">
                <label>اسم المنتج</label>
                <input type="text" id="edit-product-name" value="${biz.name}">
            </div>
            <div class="form-group">
                <label>عدد القطع</label>
                <input type="number" id="edit-china-quantity" value="${biz.quantity || 0}">
            </div>
            <div class="form-group">
                <label>وزن الشحنة (كجم)</label>
                <input type="number" step="0.01" id="edit-china-weight" value="${biz.weight || 0}">
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div class="form-group">
                    <label>سعر المنتجات ($)</label>
                    <input type="number" id="edit-china-price-usd" value="${biz.priceUsd || 0}">
                </div>
                <div class="form-group">
                    <label>سعر المنتجات (دينار)</label>
                    <input type="number" id="edit-china-price-iqd" value="${biz.priceIqd || 0}">
                </div>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div class="form-group">
                    <label>تكلفة الشحن ($)</label>
                    <input type="number" id="edit-china-shipping-usd" value="${biz.shippingUsd || 0}">
                </div>
                <div class="form-group">
                    <label>تكلفة الشحن (دينار)</label>
                    <input type="number" id="edit-china-shipping-iqd" value="${biz.shippingIqd || 0}">
                </div>
            </div>
            <div class="form-group">
                <label>تاريخ الطلب</label>
                <input type="date" id="edit-china-order-date" value="${biz.orderDate || ''}">
            </div>
        `;
    }
    
    if (biz.adCostIqd || biz.adCostUsd) {
        editFormHtml += `
            <hr style="border: 0.5px solid var(--border-color); margin: 20px 0;">
            <h3 style="color: var(--accent-color); margin-bottom: 15px;">إعلان ممول</h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div class="form-group">
                    <label>تكلفة الإعلان ($)</label>
                    <input type="number" id="edit-ad-cost-usd" value="${biz.adCostUsd || 0}">
                </div>
                <div class="form-group">
                    <label>تكلفة الإعلان (دينار)</label>
                    <input type="number" id="edit-ad-cost-iqd" value="${biz.adCostIqd || 0}">
                </div>
            </div>
        `;
    }
    
    modalBody.innerHTML = editFormHtml;
    modal.style.display = 'flex';
}

async function saveEditBusiness() {
    if (!currentEditBusinessId) return;
    
    const biz = businesses.find(b => b.id === currentEditBusinessId);
    const name = document.getElementById('edit-product-name').value;
    
    if (!name) {
        alert('يرجى إدخال اسم المنتج');
        return;
    }

    let updateData = { name };

    if (biz.type === 'local') {
        updateData.location = document.getElementById('edit-purchase-location').value;
        updateData.date = document.getElementById('edit-purchase-date').value;
        updateData.quantity = parseInt(document.getElementById('edit-local-quantity').value) || 0;
        updateData.totalCost = parseFloat(document.getElementById('edit-local-total-cost').value) || 0;
        updateData.totalExpenses = updateData.totalCost;
    } else {
        updateData.quantity = parseInt(document.getElementById('edit-china-quantity').value) || 0;
        updateData.weight = parseFloat(document.getElementById('edit-china-weight').value) || 0;
        updateData.priceUsd = parseFloat(document.getElementById('edit-china-price-usd').value) || 0;
        updateData.priceIqd = parseFloat(document.getElementById('edit-china-price-iqd').value) || 0;
        updateData.shippingUsd = parseFloat(document.getElementById('edit-china-shipping-usd').value) || 0;
        updateData.shippingIqd = parseFloat(document.getElementById('edit-china-shipping-iqd').value) || 0;
        updateData.orderDate = document.getElementById('edit-china-order-date').value;
        
        updateData.totalExpenses = (updateData.priceIqd || 0) + (updateData.shippingIqd || 0);
    }

    // Check if ad cost fields exist
    const adUsdField = document.getElementById('edit-ad-cost-usd');
    const adIqdField = document.getElementById('edit-ad-cost-iqd');
    if (adUsdField && adIqdField) {
        updateData.adCostUsd = parseFloat(adUsdField.value) || 0;
        updateData.adCostIqd = parseFloat(adIqdField.value) || 0;
        updateData.totalExpenses += updateData.adCostIqd;
    }

    try {
        const bizRef = ref(db, `businesses/${currentEditBusinessId}`);
        await update(bizRef, updateData);
        alert('تم تعديل البزنس بنجاح');
        document.getElementById('edit-business-modal').style.display = 'none';
    } catch (e) {
        console.error(e);
        alert('خطأ في التحديث');
    }
}

// --- عرض تفاصيل المبيعات ---

window.openSalesDetails = function(id) {
    const biz = businesses.find(b => b.id === id);
    const modal = document.getElementById('sales-modal');
    const modalBody = document.getElementById('sales-modal-body');
    
    const sales = biz.sales ? (Array.isArray(biz.sales) ? biz.sales : Object.values(biz.sales)) : [];
    
    if (sales.length === 0) {
        modalBody.innerHTML = '<p style="text-align: center; color: #888;">لا توجد مبيعات حتى الآن</p>';
    } else {
        let salesHtml = '<div class="sales-table">';
        sales.forEach((sale, index) => {
            const saleDate = new Date(sale.date).toLocaleDateString('ar-EG');
            salesHtml += `
                <div class="sales-row">
                    <div class="sales-cell"><strong>البيعة #${index + 1}</strong></div>
                    <div class="sales-cell">
                        <span class="sales-label">التاريخ:</span>
                        <span class="sales-value">${saleDate}</span>
                    </div>
                    <div class="sales-cell">
                        <span class="sales-label">الكمية:</span>
                        <span class="sales-value">${sale.quantity} قطعة</span>
                    </div>
                    <div class="sales-cell">
                        <span class="sales-label">السعر:</span>
                        <span class="sales-value">${sale.price.toLocaleString()} د.ل</span>
                    </div>
                    <div class="sales-cell">
                        <span class="sales-label">الإجمالي:</span>
                        <span class="sales-value">${sale.revenue.toLocaleString()} د.ل</span>
                    </div>
                </div>
            `;
        });
        salesHtml += '</div>';
        modalBody.innerHTML = salesHtml;
    }
    
    modal.style.display = 'flex';
}

// --- الإحصائيات ---

function updateDashboard() {
    const total = businesses.length;
    const active = businesses.filter(b => b.status === 'active').length;
    const closed = businesses.filter(b => b.status === 'closed').length;
    
    let totalRevenue = 0;
    let totalExpenses = 0;
    let totalProfit = 0;
    let totalLosses = 0;
    let profitableCount = 0;

    businesses.forEach(b => {
        const revenue = (b.totalRevenue || 0);
        const expenses = (b.totalExpenses || 0);
        const profit = revenue - expenses;
        
        totalRevenue += revenue;
        totalExpenses += expenses;
        totalProfit += profit;
        
        if (profit < 0) {
            totalLosses += Math.abs(profit);
        } else if (profit > 0) {
            profitableCount++;
        }
    });

    const avgProfit = totalProfit;
    const successRate = total > 0 ? ((profitableCount / total) * 100).toFixed(2) : 0;

    const elements = {
        'stat-total-business': total,
        'stat-active-business': active,
        'stat-closed-business': closed,
        'stat-total-profit': totalRevenue.toLocaleString() + ' د.ل',
        'stat-total-expenses': totalExpenses.toLocaleString() + ' د.ل',
        'stat-total-losses': totalLosses.toLocaleString() + ' د.ل',
        'stat-avg-profit': avgProfit.toLocaleString() + ' د.ل',
        'stat-success-rate': successRate + '%'
    };

    for (let id in elements) {
        const el = document.getElementById(id);
        if (el) el.innerText = elements[id];
    }

    renderCharts();
}

function renderCharts() {
    renderProfitChart();
    renderExpensesChart();
    renderStatusChart();
}

function renderProfitChart() {
    const canvas = document.getElementById('profitChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (profitChart) {
        profitChart.destroy();
    }

    const labels = businesses.map(b => b.name);
    const profits = businesses.map(b => ((b.totalRevenue || 0) - (b.totalExpenses || 0)));
    const expenses = businesses.map(b => (b.totalExpenses || 0));

    profitChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'الأرباح/الخسائر',
                    data: profits,
                    backgroundColor: '#d4af37',
                    borderColor: '#d4af37',
                    borderWidth: 1
                },
                {
                    label: 'المصروفات',
                    data: expenses,
                    backgroundColor: '#333',
                    borderColor: '#333',
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: { beginAtZero: true, grid: { color: '#222' }, ticks: { color: '#888' } },
                x: { grid: { display: false }, ticks: { color: '#888' } }
            },
            plugins: { legend: { labels: { color: '#e0e0e0' } } }
        }
    });
}

function renderExpensesChart() {
    const canvas = document.getElementById('expensesChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (expensesChart) {
        expensesChart.destroy();
    }

    const labels = businesses.map(b => b.name);
    const expenses = businesses.map(b => (b.totalExpenses || 0));

    expensesChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [
                {
                    data: expenses,
                    backgroundColor: [
                        '#d4af37',
                        '#ff6b6b',
                        '#4ecdc4',
                        '#45b7d1',
                        '#96ceb4',
                        '#ffeaa7',
                        '#dfe6e9'
                    ],
                    borderColor: '#1e1e1e',
                    borderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { labels: { color: '#e0e0e0' } }
            }
        }
    });
}

function renderStatusChart() {
    const canvas = document.getElementById('statusChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (statusChart) {
        statusChart.destroy();
    }

    const active = businesses.filter(b => b.status === 'active').length;
    const closed = businesses.filter(b => b.status === 'closed').length;

    statusChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['نشط', 'مغلق'],
            datasets: [
                {
                    data: [active, closed],
                    backgroundColor: ['#28a745', '#ff4d4d'],
                    borderColor: '#1e1e1e',
                    borderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { labels: { color: '#e0e0e0' } }
            }
        }
    });
}

function resetAddForm() {
    document.getElementById('product-name').value = '';
    document.getElementById('is-sponsored-add').checked = false;
    document.getElementById('sponsored-fields-add').classList.add('hidden');
    document.querySelectorAll('.form-container input').forEach(input => input.value = '');
}

// --- أرشيف البزنس ---

function renderArchive() {
    const archiveList = document.getElementById('archive-list');
    if (!archiveList) return;
    archiveList.innerHTML = '';

    if (businesses.length === 0) {
        archiveList.innerHTML = '<p style="text-align: center; color: #888; padding: 40px;">لا توجد بزنسات حتى الآن</p>';
        return;
    }

    businesses.forEach(biz => {
        const profit = (biz.totalRevenue || 0) - (biz.totalExpenses || 0);
        const isProfit = profit >= 0;
        const createdDate = new Date(biz.createdAt).toLocaleDateString('ar-EG');
        const closedDate = biz.closedAt ? new Date(biz.closedAt).toLocaleDateString('ar-EG') : '-';
        
        const archiveItem = document.createElement('div');
        archiveItem.className = 'archive-item';
        
        let detailsHtml = '';
        
        if (biz.type === 'local') {
            detailsHtml = `
                <div class="archive-detail-row">
                    <span class="archive-detail-label">مكان الشراء:</span>
                    <span class="archive-detail-value">${biz.location || '-'}</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">تاريخ الشراء:</span>
                    <span class="archive-detail-value">${biz.date || '-'}</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">الكمية الأصلية:</span>
                    <span class="archive-detail-value">${biz.quantity || 0} قطعة</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">التكلفة الكلية:</span>
                    <span class="archive-detail-value">${(biz.totalCost || 0).toLocaleString()} د.ل</span>
                </div>
            `;
        } else {
            detailsHtml = `
                <div class="archive-detail-row">
                    <span class="archive-detail-label">الكمية الأصلية:</span>
                    <span class="archive-detail-value">${biz.quantity || 0} قطعة</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">وزن الشحنة:</span>
                    <span class="archive-detail-value">${(biz.weight || 0).toFixed(2)} كجم</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">سعر المنتجات (دولار):</span>
                    <span class="archive-detail-value">$${(biz.priceUsd || 0).toFixed(2)}</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">سعر المنتجات (دينار):</span>
                    <span class="archive-detail-value">${(biz.priceIqd || 0).toLocaleString()} د.ل</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">تكلفة الشحن (دولار):</span>
                    <span class="archive-detail-value">$${(biz.shippingUsd || 0).toFixed(2)}</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">تكلفة الشحن (دينار):</span>
                    <span class="archive-detail-value">${(biz.shippingIqd || 0).toLocaleString()} د.ل</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">تاريخ الطلب:</span>
                    <span class="archive-detail-value">${biz.orderDate || '-'}</span>
                </div>
            `;
        }

        let adCostHtml = '';
        if (biz.adCostIqd || biz.adCostUsd) {
            adCostHtml = `
                <div class="archive-detail-row">
                    <span class="archive-detail-label">تكلفة الإعلان (دولار):</span>
                    <span class="archive-detail-value">$${(biz.adCostUsd || 0).toFixed(2)}</span>
                </div>
                <div class="archive-detail-row">
                    <span class="archive-detail-label">تكلفة الإعلان (دينار):</span>
                    <span class="archive-detail-value">${(biz.adCostIqd || 0).toLocaleString()} د.ل</span>
                </div>
            `;
        }

        const remainingQty = calculateRemainingQuantity(biz);
        const soldQty = (biz.quantity || 0) - remainingQty;

        archiveItem.innerHTML = `
            <div class="archive-item-header">
                <div class="archive-item-title">
                    <h3>${biz.name}</h3>
                </div>
                <div class="archive-stat-box">
                    <label>النوع</label>
                    <div class="value">${biz.type === 'local' ? 'محلي' : 'من الصين'}</div>
                </div>
                <div class="archive-stat-box">
                    <label>الكمية المباعة</label>
                    <div class="value">${soldQty}</div>
                </div>
                <div class="archive-stat-box">
                    <label>الحالة</label>
                    <span class="archive-item-status ${biz.status}">
                        ${biz.status === 'active' ? 'نشط' : 'مغلق'}
                    </span>
                </div>
            </div>

            <div class="archive-item-details">
                <div>
                    <h4 style="color: var(--accent-color); margin-bottom: 15px;">بيانات البزنس</h4>
                    ${detailsHtml}
                    ${adCostHtml}
                </div>
                <div>
                    <h4 style="color: var(--accent-color); margin-bottom: 15px;">الأرباح والمصروفات</h4>
                    <div class="archive-detail-row">
                        <span class="archive-detail-label">إجمالي المصروفات:</span>
                        <span class="archive-detail-value">${(biz.totalExpenses || 0).toLocaleString()} د.ل</span>
                    </div>
                    <div class="archive-detail-row">
                        <span class="archive-detail-label">إجمالي المبيعات:</span>
                        <span class="archive-detail-value">${(biz.totalRevenue || 0).toLocaleString()} د.ل</span>
                    </div>
                    <div class="archive-detail-row">
                        <span class="archive-detail-label">صافي الربح/الخسارة:</span>
                        <span class="archive-detail-value ${isProfit ? 'profit' : 'loss'}">${profit.toLocaleString()} د.ل</span>
                    </div>
                    ${biz.profitMargin !== undefined ? `
                        <div class="archive-detail-row">
                            <span class="archive-detail-label">نسبة الربح:</span>
                            <span class="archive-detail-value ${isProfit ? 'profit' : 'loss'}">${biz.profitMargin}%</span>
                        </div>
                    ` : ''}
                </div>
            </div>

            <div class="archive-item-footer">
                <div class="archive-item-date">
                    <strong>تاريخ الإنشاء:</strong> ${createdDate}
                    ${biz.closedAt ? ` | <strong>تاريخ الإغلاق:</strong> ${closedDate}` : ''}
                </div>
                <div class="archive-item-actions">
                    <button class="btn btn-small btn-primary" onclick="openEditBusiness('${biz.id}')">تعديل</button>
                    <button class="btn btn-small btn-success" onclick="openSalesDetails('${biz.id}')">المبيعات</button>
                </div>
            </div>
        `;

        archiveList.appendChild(archiveItem);
    });
}

// Update archive when businesses change
function updateArchive() {
    renderArchive();
}
