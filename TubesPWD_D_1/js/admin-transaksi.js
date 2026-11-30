// AMBIL ELEMEN XHTML

const transactionTableBody = document.getElementById("data-transaction");
const transactionModal = document.getElementById("transaction-detail-modal");
const closeModalButton = document.getElementById("close-detail-modal");
const closeDetailButton = document.getElementById("close-detail-button");

// Elemen Edit Transaction Modal
const editTransactionModal = document.getElementById("edit-transaction-modal");
const closeEditModalButton = document.getElementById("close-edit-modal");
const cancelEditButton = document.getElementById("cancel-edit-button");
const saveStatusButton = document.getElementById("save-status-button");

const editTransactionId = document.getElementById("edit-transaction-id");
const editTransactionStatus = document.getElementById("edit-transaction-status");

// Elemen sort
const sortSelect = document.getElementById("sorting-select");
const searchInput = document.getElementById("transaction-search");
const typeFilter = document.getElementById("filter-type");
const statusFilter = document.getElementById("filter-status");

const btnSignOut = document.querySelector("#sign-out-button");

const dataTransaction = document.getElementById("data-transaction");

const TRANSACTION_API = "adminTransaksi.php";

let selectedTransactionId = "";
let requestCounter = 0;
let searchTimer = null;

let toastTimer = null;

function showNotification(message, type = "success") {
    const toast = document.getElementById("transaction-toast");
    const toastMessage = document.getElementById("transaction-toast-message");

    if (!toast || !toastMessage) {
        console.error(message);
        return;
    }

    clearTimeout(toastTimer);

    toast.classList.remove("toast-error");

    if (type === "error") {
        toast.classList.add("toast-error");
    }

    toastMessage.textContent = message;
    toast.classList.remove("hidden");

    toastTimer = setTimeout(function() {
        toast.classList.add("hidden");
    }, 2500);
}

function buatStatusBadge(status) {
    const statusSpan = document.createElement("span");

    const statusClass = {
        processed: "processing",
        shipped: "shipped",
        done: "completed",
        cancelled: "cancelled"
    };

    statusSpan.className =
        "status " + (statusClass[status] || "processing");

    statusSpan.textContent =
        status.charAt(0).toUpperCase() + status.slice(1);

    return statusSpan;
}


// ==========================================
// FORMAT TANGGAL
// ==========================================

function formatTanggal(tanggal) {
    if (!tanggal) return "-";

    // Jika PHP sudah mengirim format 29 Nov 2026,
    // tampilkan langsung tanpa mengubahnya.
    if (/^\d{2} [A-Za-z]{3} \d{4}$/.test(tanggal)) {
        return tanggal;
    }

    const tanggalDate = new Date(
        tanggal.replace(" ", "T")
    );

    if (isNaN(tanggalDate.getTime())) {
        return tanggal;
    }

    return tanggalDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


// ==========================================
// TAMPILKAN DETAIL TRANSAKSI
// ==========================================

if (transactionTableBody) {
    transactionTableBody.addEventListener("click", function(event) {
        const clickedLink = event.target.closest(".view-details");

        if (!clickedLink) return;

        event.preventDefault();

        const row = clickedLink.closest("tr");

        if (!row) return;

        const transaction = JSON.parse(
            row.getAttribute("data-transaction")
        );

        document.getElementById("detail-transaction-id").textContent =
            transaction.id_transaksi || "-";

        document.getElementById("detail-vehicle-name").textContent =
            transaction.kendaraan || "-";

        document.getElementById("detail-vehicle-price").textContent =
            transaction.harga || "-";

        document.getElementById("detail-vehicle-image").src =
            transaction.foto ||
            "../TubesPWD_D_1/images/Kendaraan Darat/Ariel Nomad.svg";

        document.getElementById("detail-transaction-address").textContent =
            transaction.alamat_pengiriman || "-";

        document.getElementById("detail-transaction-date").textContent =
            formatTanggal(transaction.tanggal_transaksi);

        document.getElementById("detail-transaction-status").textContent =
            transaction.status || "-";

        if (transactionModal) {
            transactionModal.style.display = "flex";
        }
    });
}


// ==========================================
// TUTUP POPUP DETAIL
// ==========================================

function closeTransactionModal() {
    if (transactionModal) {
        transactionModal.style.display = "none";
    }
}

if (closeModalButton) {
    closeModalButton.addEventListener("click", closeTransactionModal);
}

if (closeDetailButton) {
    closeDetailButton.addEventListener("click", closeTransactionModal);
}

if (transactionModal) {
    transactionModal.addEventListener("click", function(event) {
        if (event.target === transactionModal) {
            closeTransactionModal();
        }
    });

    transactionModal.style.display = "none";
    transactionModal.style.position = "fixed";
    transactionModal.style.top = "0";
    transactionModal.style.left = "0";
    transactionModal.style.width = "100%";
    transactionModal.style.height = "100%";
    transactionModal.style.backgroundColor = "rgba(0, 0, 0, 0.75)";
    transactionModal.style.justifyContent = "center";
    transactionModal.style.alignItems = "center";
    transactionModal.style.zIndex = "9999";
}

// show transaction
async function tampilkanTransaksi(sort, q) {
    const myRequest = ++requestCounter;

    const type = typeFilter ? typeFilter.value : "all";
    const status = statusFilter ? statusFilter.value : "all";

    const url = TRANSACTION_API +
        "?sort=" + encodeURIComponent(sort) +
        "&q=" + encodeURIComponent(q || "") +
        "&type=" + encodeURIComponent(type) +
        "&status=" + encodeURIComponent(status);

    try {
        const response = await fetch(url, {
            headers: {
                "Accept": "application/json"
            }
        });

        // Membaca respons sebagai teks terlebih dahulu
        const responseText = await response.text();

        let result;

        try {
            result = JSON.parse(responseText);
        } catch (error) {
            throw new Error(
                "Server did not return JSON. Check the PHP endpoint URL and PHP errors."
            );
        }

        if (myRequest !== requestCounter) return;

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to fetch transactions.");    
        }

        // Tampilkan inisial admin
        var initialEl = document.getElementById("admin-initial");

        if (result.admin_initial && initialEl) {
            initialEl.textContent = result.admin_initial;
        }

        if (!dataTransaction) return;

        dataTransaction.innerHTML = "";

        if (!result.data || result.data.length === 0) {
            const emptyRow = document.createElement("tr");
            const emptyCell = document.createElement("td");

            emptyCell.colSpan = 7;
            emptyCell.textContent = "Transaction not found";

            emptyRow.appendChild(emptyCell);
            dataTransaction.appendChild(emptyRow);

            return;
        }

        result.data.forEach(transaksi => {
            const row = document.createElement("tr");

            row.setAttribute(
                "data-transaction",
                JSON.stringify(transaksi)
            );

            // Transaction ID
            const idCell = document.createElement("td");
            idCell.textContent = transaksi.id_transaksi || "-";

            // Customer
            const customerCell = document.createElement("td");
            customerCell.textContent = transaksi.customer || "-";

            // Vehicle
            const vehicleCell = document.createElement("td");
            vehicleCell.textContent = transaksi.kendaraan || "-";

            // Type
            const typeCell = document.createElement("td");
            typeCell.textContent = transaksi.tipe || "-";

            // Status
            const statusCell = document.createElement("td");
            statusCell.appendChild(
                buatStatusBadge((transaksi.status || "processed").toLowerCase())
            );

            // Date
            const dateCell = document.createElement("td");
            dateCell.textContent = formatTanggal(
                transaksi.tanggal_transaksi
            );

            // Action: View Details + Edit
            const actionCell = document.createElement("td");

            const detailsLink = document.createElement("a");
            detailsLink.href = "#";
            detailsLink.classList.add("view-details");
            detailsLink.textContent = "View Details";

            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.classList.add("edit-transaksi");
            editBtn.textContent = "Edit";

            editBtn.setAttribute(
                "data-transaction-id",
                transaksi.id_transaksi || ""
            );

            actionCell.appendChild(detailsLink);
            actionCell.appendChild(document.createTextNode(" "));
            actionCell.appendChild(editBtn);

            row.appendChild(idCell);
            row.appendChild(customerCell);
            row.appendChild(vehicleCell);
            row.appendChild(typeCell);
            row.appendChild(statusCell);
            row.appendChild(dateCell);
            row.appendChild(actionCell);

            dataTransaction.appendChild(row);
        });

    } catch (error) {
        if (myRequest !== requestCounter) return;

        console.error("Transaction Error:", error);

        if (dataTransaction) {
            dataTransaction.innerHTML = "";

            const errorRow = document.createElement("tr");
            const errorCell = document.createElement("td");

            errorCell.colSpan = 7;
            errorCell.textContent = "Failed to Load Transaction";

            errorRow.appendChild(errorCell);
            dataTransaction.appendChild(errorRow);
        }
    }
}


// edit transaction

if (transactionTableBody) {
    transactionTableBody.addEventListener("click", function(event) {
        const clickedButton = event.target.closest(".edit-transaksi");

        if (!clickedButton) return;

        selectedTransactionId =
            clickedButton.getAttribute("data-transaction-id");

        const row = clickedButton.closest("tr");

        if (!row) return;

        const transaction = JSON.parse(
            row.getAttribute("data-transaction")
        );

        if (editTransactionId) {
            editTransactionId.textContent = selectedTransactionId;
        }

        if (editTransactionStatus) {
            editTransactionStatus.value =
                (transaction.status || "processed").toLowerCase();
        }

        if (editTransactionModal) {
            editTransactionModal.style.display = "flex";
        }
    });
}


function closeEditTransactionModal() {
    if (editTransactionModal) {
        editTransactionModal.style.display = "none";
    }

    selectedTransactionId = "";
}


if (editTransactionModal) {
    editTransactionModal.style.display = "none";
}

if (closeEditModalButton) {
    closeEditModalButton.addEventListener(
        "click",
        closeEditTransactionModal
    );
}

if (cancelEditButton) {
    cancelEditButton.addEventListener(
        "click",
        closeEditTransactionModal
    );
}


// save new status
if (saveStatusButton) {
    saveStatusButton.addEventListener("click", async function() {

        if (!selectedTransactionId) {
            showNotification("Transaction ID not found.", "error");
            return;
        }

        const newStatus = editTransactionStatus.value;

        const formData = new FormData();
        formData.append("id_transaksi", selectedTransactionId);
        formData.append("status", newStatus);

        saveStatusButton.disabled = true;
        saveStatusButton.textContent = "Saving...";

        try {
            const response = await fetch(TRANSACTION_API, {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                },
                body: formData
            });

            const responseText = await response.text();

            let result;

            try {
                result = JSON.parse(responseText);
            } catch (error) {
                throw new Error(
                    "Server did not return JSON while updating status."
                );
            }

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to update transaction status."
                );
            }

            showNotification("Transaction status updated successfully.");

            closeEditTransactionModal();

            // Muat ulang tabel dengan filter yang sedang aktif
            updateTampilan();

        } catch (error) {
            console.error("Update error:", error);
            showNotification(error.message, "error");

        } finally {
            saveStatusButton.disabled = false;
            saveStatusButton.textContent = "Save Changes";
        }
    });
}


// search filter sorting

function updateTampilan() {
    const sort = sortSelect ? sortSelect.value : "date-desc";
    const q = searchInput ? searchInput.value.trim() : "";

    tampilkanTransaksi(sort, q);
}

if (typeFilter) {
    typeFilter.addEventListener("change", updateTampilan);
}

if (statusFilter) {
    statusFilter.addEventListener("change", updateTampilan);
}

if (sortSelect) {
    sortSelect.addEventListener("change", updateTampilan);
}

if (searchInput) {
    searchInput.addEventListener("input", function() {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(updateTampilan, 300);
    });

    searchInput.addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            event.preventDefault();
            clearTimeout(searchTimer);
            updateTampilan();
        }
    });
}

updateTampilan();

if (btnSignOut) {
    btnSignOut.addEventListener("click", function() {
        if (confirm("Are you sure you want to sign out?")) {
            window.location.href = "logout.php";
        }
    });
}

var initialEl = document.getElementById("admin-initial");

if (res.admin_initial && initialEl) {
    initialEl.textContent = res.admin_initial;
}