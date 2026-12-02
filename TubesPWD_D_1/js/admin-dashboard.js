// elemen statistik
const totalProcessing = document.getElementById("total-processing");
const totalShipped = document.getElementById("total-shipped");
const totalActiveRentals = document.getElementById("total-active-rentals");
const totalCompleted = document.getElementById("total-completed");

// elemen tabel
const transactionList = document.getElementById("transaction-list");

// elemen navigasi
const menuLinks = document.querySelectorAll(".menu-link");
const btnSignOut = document.querySelector("#sign-out-button");
const btnViewAll = document.querySelector("#view-all");

function loadDashboard() {
    fetch("adminDashboard.php", {
        method: "GET",
        headers: {
            "Accept": "application/json"
        }
    })

    .then(response => {
        if (!response.ok) {
            throw new Error("Failed to load dashboard data.");
        }

        return response.json();
    })

    .then(result => {

        if (!result.success) {
            throw new Error(result.message);
        }

        // Menampilkan inisial admin
        const initialEl = document.getElementById("admin-initial");

        if (result.admin_initial && initialEl) {
            initialEl.textContent = result.admin_initial;
        }

        // Menampilkan statistik
        totalProcessing.textContent = result.statistics.total_processing;
        totalShipped.textContent = result.statistics.total_shipped;
        totalActiveRentals.textContent = result.statistics.total_active_rentals;
        totalCompleted.textContent = result.statistics.total_completed;

        // Menampilkan transaksi terbaru
        displayTransactions(result.transactions);

    })

    .catch(error => {
        console.error("Dashboard Error:", error);

        transactionList.textContent = "";

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = "Failed to load dashboard data.";

        row.appendChild(cell);
        transactionList.appendChild(row);
    });
}

function displayTransactions(transactions) {
    // Mengosongkan isi tabel sebelumnya
    transactionList.textContent = "";

    // Jika belum ada transaksi
    if (transactions.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = "No transactions available.";

        row.appendChild(cell);
        transactionList.appendChild(row);

        return;
    }

    // Membuat baris untuk setiap transaksi
    transactions.forEach(transaction => {
        const row = document.createElement("tr");

        // ID transaksi
        const idCell = document.createElement("td");
        idCell.textContent = transaction.id_transaksi || "-";

        // Nama pelanggan
        const customerCell = document.createElement("td");
        customerCell.textContent = transaction.nama_pelanggan;

        // Nama kendaraan
        const vehicleCell = document.createElement("td");
        vehicleCell.textContent = transaction.kendaraan;

        // Tipe transaksi
        const typeCell = document.createElement("td");
        typeCell.textContent = transaction.tipe;

        // Status transaksi
        const statusCell = document.createElement("td");
        const statusSpan = document.createElement("span");

        const statusClass = {
            processed: "processing",
            shipped: "shipped",
            done: "completed",
            cancelled: "cancelled"
        };

        const currentStatus = (transaction.status || "processed").toLowerCase();

        statusSpan.className = "status " + (statusClass[transaction.status] || "processing");

        statusSpan.textContent =
            transaction.status.charAt(0).toUpperCase() +
            transaction.status.slice(1);

        statusCell.appendChild(statusSpan);


        // Tanggal transaksi
        const dateCell = document.createElement("td");
        const transactionDate = new Date(transaction.tanggal.replace(" ", "T"));

        if (!isNaN(transactionDate.getTime())) {
            dateCell.textContent =
                transactionDate.toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric"
                });
        } else {
            dateCell.textContent = transaction.tanggal || "-";
        }

        // Memasukkan seluruh kolom ke baris
        row.appendChild(idCell);
        row.appendChild(customerCell);
        row.appendChild(vehicleCell);
        row.appendChild(typeCell);
        row.appendChild(statusCell);
        row.appendChild(dateCell);

        // Memasukkan baris ke tabel
        transactionList.appendChild(row);

    });
}

function navigateSidebar() {
    menuLinks.forEach(link => {
        link.addEventListener("click", function() {
            menuLinks.forEach(menu => {
                menu.classList.remove("active");
            });
            this.classList.add("active");
        });
    });
}


// Logout admin

document.addEventListener("click", function (e) {
    const signOutTrigger = e.target.closest("#sign-out-button");
    if (!signOutTrigger) return;

    e.preventDefault();

    if (document.getElementById("js-sign-out-overlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "js-sign-out-overlay";
    overlay.style.cssText = [
        "position: fixed",
        "inset: 0",
        "background: rgba(0, 0, 0, 0.6)",
        "display: flex",
        "align-items: center",
        "justify-content: center",
        "z-index: 99999"
    ].join(";");

    const box = document.createElement("div");
    box.style.cssText = [
        "background: #1e1e1e",
        "color: #f3f3f3",
        "padding: 24px",
        "border-radius: 12px",
        "width: 90%",
        "max-width: 360px",
        "text-align: center",
        "box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45)",
        "border: 1px solid rgba(252, 163, 17, 0.25)"
    ].join(";");

    const desc = document.createElement("p");
    desc.textContent = "Are you sure you want to sign out?";
    desc.style.cssText = "margin: 0 0 20px 0; color: #f3f3f3; font-size: 16px;";

    const actions = document.createElement("div");
    actions.style.cssText = "display: flex; gap: 12px; justify-content: center;";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText = [
        "padding: 8px 16px",
        "cursor: pointer",
        "background: transparent",
        "color: #fca311",
        "border: 1px solid #fca311",
        "border-radius: 8px"
    ].join(";");

    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.textContent = "Sign Out";
    confirmBtn.style.cssText = [
        "padding: 8px 16px",
        "cursor: pointer",
        "background: #fca311",
        "color: #1e1e1e",
        "border: 1px solid #fca311",
        "border-radius: 8px",
        "font-weight: 600"
    ].join(";");

    cancelBtn.addEventListener("click", function () {
        overlay.remove();
    });

    confirmBtn.addEventListener("click", function () {
        window.location.href = "logout.php";
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    box.appendChild(desc);
    box.appendChild(actions);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
});

if (btnSignOut) {
    btnSignOut.addEventListener("click", function (e) {
        e.preventDefault();
        openSignOutModal();
    });
}


// Tombol View All
if (btnViewAll) {
    btnViewAll.href = "admin-transaksi.xhtml";
}

// Menjalankan fungsi ketika halaman dibuka
navigateSidebar();
loadDashboard();