/* === POP UP VIEW DETAILS ===*/

// 1. DATA CONTOH TRANSAKSI

const transactionData = {
    "TRX-001": {
        vehicleName: "Toyota Avanza",
        vehiclePrice: "IDR 250.000.000",
        vehicleImage: "../TubesPWD_D_1/images/Kendaraan Darat/Ariel Nomad.svg",
        address: "Yogyakarta, Indonesia",
        transactionDate: "29 November 2026",
        status: "Processing"
    }
};


// 2. AMBIL ELEMEN XHTML

const transactionTableBody = document.getElementById("data-transaction");
const transactionModal = document.getElementById("transaction-detail-modal");
const closeModalButton = document.getElementById("close-detail-modal");
const closeDetailButton = document.getElementById("close-detail-button");


//3. TAMPILKAN DETAIL TRANSAKSI

if (transactionTableBody) {
    transactionTableBody.addEventListener("click", function(event) {
        const clickedLink = event.target.closest(".view-details");

        if (clickedLink) {
            event.preventDefault();

            // Ambil ID transaksi dari tombol
            const transactionId = clickedLink.getAttribute("data-transaction-id");

            // Cari data transaksi berdasarkan ID
            const transaction = transactionData[transactionId];

            if (!transaction) {
                console.log("Data transaksi tidak ditemukan");
                return;
            }

            // Tampilkan data ke dalam pop-up
            const idEl = document.getElementById("detail-transaction-id");
            const nameEl = document.getElementById("detail-vehicle-name");
            const priceEl = document.getElementById("detail-vehicle-price");
            const imageEl = document.getElementById("detail-vehicle-image");
            const addressEl = document.getElementById("detail-transaction-address");
            const dateEl = document.getElementById("detail-transaction-date");
            const statusEl = document.getElementById("detail-transaction-status");

            if (idEl) idEl.textContent = transactionId;
            if (nameEl) nameEl.textContent = transaction.vehicleName;
            if (priceEl) priceEl.textContent = transaction.vehiclePrice;
            if (imageEl) imageEl.src = transaction.vehicleImage;
            if (addressEl) addressEl.textContent = transaction.address;
            if (dateEl) dateEl.textContent = transaction.transactionDate;
            if (statusEl) statusEl.textContent = transaction.status;

            // Tampilkan pop-up
            if (transactionModal) {
                transactionModal.style.display = "flex";
            }
        }
    });
}


// 4. FUNGSI MENUTUP POP-UP

function closeTransactionModal() {
    if (transactionModal) {
        transactionModal.style.display = "none";
    }
}


// 5. TOMBOL CLOSE POP-UP

if (closeModalButton) {
    closeModalButton.addEventListener("click", closeTransactionModal);
}

if (closeDetailButton) {
    closeDetailButton.addEventListener("click", closeTransactionModal);
}


//6. KLIK AREA DI LUAR POP-UP

if (transactionModal) {
    transactionModal.addEventListener("click", function(event) {
        if (event.target === transactionModal) {
            closeTransactionModal();
        }
    });
}



// 7. TUTUP POP-UP DENGAN TOMBOL ESCAPE

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        closeTransactionModal();
    }
});


// 8. ATUR TAMPILAN AWAL POP UP 

if (transactionModal) {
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


// ==== search & sort ====

// sorting transaction
var sortSelect = document.getElementById("sorting-select");
var searchInput = document.getElementById("transaction-search");
var dataTransaction = document.getElementById("data-transaction");
var resetBtn = document.getElementById("btn-reset");

// membuang respons lama kalau ada response baru
var requestCounter = 0;
var searchTimer = null;

// Function to retrieve transactions
async function tampilkanTransaksi(sort, q) {
    var myRequest = ++requestCounter;

    var url = "transaction.php?sort=" + encodeURIComponent(sort) +
              "&q=" + encodeURIComponent(q || "");

    try {
        const response = await fetch(url);
        const result = await response.json();

        if (myRequest !== requestCounter) {
            return;
        }

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to fetch data");
        }

        if (dataTransaction) {
            dataTransaction.innerHTML = "";
            dataTransaction.style.color = "";

            if (result.data.length === 0) {
                const emptyRow = document.createElement("tr");
                const emptyCell = document.createElement("td");

                emptyCell.colSpan = 6;
                emptyCell.textContent = "Transaction not found";
                emptyRow.appendChild(emptyCell);
                dataTransaction.appendChild(emptyRow);
                return;
            }

            result.data.forEach(transaksi => {
                if (transaksi.id_transaksi) {
                    transactionData[transaksi.id_transaksi] = {
                        vehicleName: transaksi.kendaraan || "-",
                        vehiclePrice: transaksi.harga || "-",
                        vehicleImage: transaksi.foto || "../TubesPWD_D_1/images/Kendaraan Darat/Ariel Nomad.svg",
                        address: transaksi.alamat_pengiriman || "-",
                        transactionDate: transaksi.tanggal_transaksi || "-",
                        status: transaksi.status || "-"
                    };
                }

                const row = document.createElement("tr");

                const idCell = document.createElement("td");
                idCell.textContent = transaksi.id_transaksi || "-";

                const customerCell = document.createElement("td");
                customerCell.textContent = transaksi.customer || "-";

                const vehicleCell = document.createElement("td");
                vehicleCell.textContent = transaksi.kendaraan || "-";

                const typeCell = document.createElement("td");
                typeCell.textContent = transaksi.tipe || "-";

                const detailsCell = document.createElement("td");
                const detailsLink = document.createElement("a");
                detailsLink.href = "#";
                detailsLink.classList.add("view-details");
                detailsLink.setAttribute("data-transaction-id", transaksi.id_transaksi || "");
                detailsLink.textContent = "View Details";
                detailsCell.appendChild(detailsLink);

                const actionCell = document.createElement("td");
                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.classList.add("edit-transaksi");
                editBtn.setAttribute("data-transaction-id", transaksi.id_transaksi || "");
                editBtn.textContent = "Edit";
                actionCell.appendChild(editBtn);

                row.appendChild(idCell);
                row.appendChild(customerCell);
                row.appendChild(vehicleCell);
                row.appendChild(typeCell);
                row.appendChild(detailsCell);
                row.appendChild(actionCell);

                dataTransaction.appendChild(row);
            });
        }
    } catch (error) {
        if (myRequest !== requestCounter) {
            return;
        }

        console.error("Error: ", error);

        if (dataTransaction) {
            dataTransaction.innerHTML = "";
            const errorRow = document.createElement("tr");
            const errorCell = document.createElement("td");

            errorCell.colSpan = 6;
            errorCell.textContent = "Failed to Load Transaction";
            errorRow.appendChild(errorCell);
            dataTransaction.appendChild(errorRow);
        }
    }
}

function updateTampilan() {
    let sort = "type";
    let q = "";

    if (sortSelect) {
        sort = sortSelect.value;
    } else {
        sort = "type";
    }

    if (searchInput) {
        q = searchInput.value.trim();
    } else {
        q = "";
    }

    tampilkanTransaksi(sort, q);
}

if (sortSelect) {
    sortSelect.addEventListener("change", updateTampilan);
}

if (searchInput) {
    searchInput.addEventListener("input", function() {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(updateTampilan, 300);
    });

    searchInput.addEventListener("keydown", function(e) {
        if (e.key === "Enter") {
            e.preventDefault();
            clearTimeout(searchTimer);
            updateTampilan();
        }
    });
}

if (resetBtn) {
    resetBtn.addEventListener("click", function() {
        if (sortSelect) {
            sortSelect.value = "type";
        }

        if (searchInput) {
            searchInput.value = "";
        }

        clearTimeout(searchTimer);
        updateTampilan();
    });
}

// Display all transactions when the page first opens
updateTampilan();