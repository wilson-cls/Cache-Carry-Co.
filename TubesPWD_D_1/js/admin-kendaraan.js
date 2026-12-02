document.addEventListener("DOMContentLoaded", function () {
    var API_URL = "adminKendaraan.php";
    
    // elemen search
    var searchInput = document.getElementById("search-vehicle");
    var allVehicles = [];

    // elemen DOM utama untuk daftar card, notifikasi, dan modal form
    var vehicleList = document.getElementById("vehicle-list");
    var toastEl = document.getElementById("toast-notification");
    var modal = document.getElementById("vehicle-form-modal");
    var form = document.getElementById("vehicle-form");
    var formHeading = document.getElementById("form-heading");
    var categorySelect = document.getElementById("input-category");
    var addBtn = document.getElementById("btn-open-add");
    var closeBtn = document.getElementById("close-modal-btn");
    var cancelBtn = document.getElementById("cancel-form-btn");
    var saveBtn = document.getElementById("save-vehicle-btn");

    var toastTimer = null;

    // mapping id_kategori
    var CATEGORIES = [
        { id: 1, name: "Air" },
        { id: 2, name: "Sea" },
        { id: 3, name: "Land" }
    ];

    initCategoryOptions();
    loadVehicles();

    // message / err handling
    function showToast(message, isError) {
        if (!toastEl) {
            return;
        }
        toastEl.textContent = message;
        toastEl.classList.remove("hidden");
        if (isError) {
            toastEl.classList.add("toast-error");
        } else {
            toastEl.classList.remove("toast-error");
        }

        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastTimer = setTimeout(function () {
            toastEl.classList.add("hidden");
        }, 3000);
    }



    // Isi dropdown pilihan kategori pada form modal (form edit & create)
    function initCategoryOptions() {
        if (!categorySelect) {
            return;
        }
        for (var i = 0; i < CATEGORIES.length; i++) {
            var opt = document.createElement("option");
            opt.value = CATEGORIES[i].id;
            opt.textContent = CATEGORIES[i].name;
            categorySelect.appendChild(opt);
        }
    }

    function getCategoryName(idKategori) {
        for (var i = 0; i < CATEGORIES.length; i++) {
            if (String(CATEGORIES[i].id) === String(idKategori)) {
                return CATEGORIES[i].name;
            }
        }
        return "Category #" + idKategori;
    }

    function closeModal() {
        if (modal) {
            modal.classList.add("hidden");
        }
    }

    // modal dalam mode create
    if (addBtn) {
        addBtn.onclick = function () {
            if (form) {
                form.reset();
            }
            var editIdEl = document.getElementById("edit-vehicle-id");
            if (editIdEl) {
                editIdEl.value = "";
            }
            if (formHeading) {
                formHeading.textContent = "Add Vehicle";
            }
            if (modal) {
                modal.classList.remove("hidden");
            }
        };
    }

    if (closeBtn) {
        closeBtn.onclick = closeModal;
    }

    if (cancelBtn) {
        cancelBtn.onclick = closeModal;
    }

    // Kirim data 'create' / 'update' ke BE via POST FormData
    function submitVehicleForm() {
        if (!form) {
            return;
        }

        if (!categorySelect || !categorySelect.value) {
            showToast("Please choose a category.", true);
            return;
        }

        var editIdEl = document.getElementById("edit-vehicle-id");
        var idVal = editIdEl ? editIdEl.value : "";
        var actionName = idVal ? "update" : "create";

        // field modal form
        var formData = new FormData();
        formData.append("action", actionName);
        formData.append("id_kendaraan", idVal);
        formData.append("nama", document.getElementById("input-name").value);
        formData.append("merek", document.getElementById("input-brand").value);
        formData.append("id_kategori", categorySelect.value);
        formData.append("kapasitas_penumpang", document.getElementById("input-capacity").value);
        formData.append("kecepatan", document.getElementById("input-speed").value);
        formData.append("tahun", document.getElementById("input-year").value);
        formData.append("deskripsi", document.getElementById("input-description").value);
        formData.append("harga_jual", document.getElementById("input-buy-price").value);
        formData.append("harga_sewa", document.getElementById("input-rent-price").value);
        formData.append("stok_jual", document.getElementById("input-buy-stock").value);
        formData.append("stok_sewa", document.getElementById("input-rent-stock").value);

        var fileInput = document.getElementById("input-photo");
        if (fileInput && fileInput.files && fileInput.files[0]) {
            formData.append("foto", fileInput.files[0]);
        }

        var xhr = new XMLHttpRequest();
        xhr.open("POST", API_URL, true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState === 4) {
                console.log("HTTP Status:", xhr.status);
                console.log("Server Response:", xhr.responseText);

                if (xhr.status === 200) {
                    try {
                        var res = JSON.parse(xhr.responseText);

                        if (res.success) {
                            var msg = actionName === "update"
                                ? "Vehicle updated successfully"
                                : "Vehicle added successfully";

                            closeModal();
                            loadVehicles();
                            showToast(msg, false);
                        } else {
                            showToast(res.message || "Failed to save vehicle.", true);
                        }
                    } catch (err) {
                        showToast("Invalid server response.", true);
                        console.error(err);
                    }
                } else {
                    showToast("Failed to save vehicle. HTTP " + xhr.status, true);
                }
            }
        };
        xhr.send(formData);
    }

    if (form) {
        form.onsubmit = function (e) {
            e.preventDefault();
            submitVehicleForm();
        };
    }

    if (saveBtn) {
        saveBtn.onclick = function (e) {
            e.preventDefault();
            submitVehicleForm();
        };
    }

    // ambil list kendaraan dari BE (?action=read) & render
    function loadVehicles() {
        if (!vehicleList) {
            return;
        }

        var xhr = new XMLHttpRequest();
        xhr.open("GET", API_URL + "?action=read", true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState === 4 && xhr.status === 200) {
                try {
                    
                    var res = JSON.parse(xhr.responseText);
                    var initialEl = document.getElementById("admin-initial");
                    if (res.admin_initial && initialEl) {
                        initialEl.textContent = res.admin_initial;
                    }
                    allVehicles = res.data || [];
                    renderVehicles(allVehicles);
                } catch (err) {
                    vehicleList.innerHTML = '<p class="empty-message">Failed to load vehicles.</p>';
                }
            }
        };
        xhr.send();
    }

    if (searchInput) {
        searchInput.oninput = function () {
            var keyword = searchInput.value.toLowerCase().trim();

            var filteredVehicles = allVehicles.filter(function (v) {
                var nama = (v.nama || "").toLowerCase();
                var merek = (v.merek || "").toLowerCase();

                return nama.includes(keyword) || merek.includes(keyword);
            });

            renderVehicles(filteredVehicles);
        };
    }

    // vehicle card
    function renderVehicles(items) {
        if (!vehicleList) {
            return;
        }

        vehicleList.innerHTML = "";

        if (items.length === 0) {
            vehicleList.innerHTML = '<p class="empty-message">No vehicles in database.</p>';
            return;
        }

        for (var i = 0; i < items.length; i++) {
            (function (v) {
                var card = document.createElement("div");
                card.className = "vehicle-card";

                var photoSrc = v.foto ? v.foto : "../TubesPWD_D_1/images/Logo.svg";
                var brandText = v.merek ? v.merek : "-";

                // Struktur card untuk nampilih foto, nama, merek, harga buy & rent
                card.innerHTML =
                    '<div class="card-photo">' +
                        '<img src="' + photoSrc + '" alt="' + v.nama + '" />' +
                        '<span class="status-tag">' + (v.tahun || "-") + '</span>' +
                    '</div>' +
                    '<div class="card-content">' +
                        '<h3 class="vehicle-title">' + v.nama + '</h3>' +
                        '<span class="category-label">' + brandText + '</span>' +
                        '<div class="price-box">' +
                        '<div><small>Buy:</small> ' + Number(v.harga_jual).toLocaleString() + '</div>' +
                        '<div><small>Rent:</small> ' + Number(v.harga_sewa).toLocaleString() + '</div>' +
                    '</div>' +
                        '<div class="card-buttons">' +
                            '<button type="button" class="edit-btn">Edit</button>' +
                            '<button type="button" class="delete-btn">Delete</button>' +
                        '</div>' +
                    '</div>';

                // Isi form modal dengan data kendaraan yang dipilih untuk mode edit
                var editBtn = card.querySelector(".edit-btn");
                if (editBtn) {
                    editBtn.onclick = function () {
                        document.getElementById("edit-vehicle-id").value = v.id_kendaraan;
                        document.getElementById("input-name").value = v.nama || "";
                        document.getElementById("input-brand").value = v.merek || "";
                        if (categorySelect) {
                            categorySelect.value = v.id_kategori;
                        }
                        document.getElementById("input-capacity").value = v.kapasitas_penumpang || "";
                        document.getElementById("input-speed").value = v.kecepatan || "";
                        document.getElementById("input-year").value = v.tahun || "";
                        document.getElementById("input-description").value = v.deskripsi || "";
                        document.getElementById("input-photo").value = "";
                        document.getElementById("input-buy-price").value = v.harga_jual || 0;
                        document.getElementById("input-rent-price").value = v.harga_sewa || 0;
                        document.getElementById("input-buy-stock").value = v.stok_jual || 0;
                        document.getElementById("input-rent-stock").value = v.stok_sewa || 0;

                        if (formHeading) {
                            formHeading.textContent = "Edit Vehicle";
                        }
                        if (modal) {
                            modal.classList.remove("hidden");
                        }
                    };
                }

                var deleteBtn = card.querySelector(".delete-btn");
                if (deleteBtn) {
                    deleteBtn.onclick = function () {
                        var confirmation = confirm(
                            "Are you sure you want to delete this vehicle?"
                        );

                        if (confirmation) {
                            deleteVehicle(v.id_kendaraan);
                        }
                    };
                }

                vehicleList.appendChild(card);
            })(items[i]);
        }
    }

    // Kirim permintaan delete berdasarkan id_kendaraan
    function deleteVehicle(id) {
        var formData = new FormData();
        formData.append("action", "delete");
        formData.append("id_kendaraan", id);

        var xhr = new XMLHttpRequest();
        xhr.open("POST", API_URL, true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState === 4 && xhr.status === 200) {
                try {
                    var res = JSON.parse(xhr.responseText);
                    if (res.success) {
                        loadVehicles();
                        showToast("Vehicle deleted successfully", false);
                    } else {
                        showToast(res.message || "Failed to delete vehicle.", true);
                    }
                } catch (err) {
                    showToast("Invalid server response.", true);
                }
            }
        };
        xhr.send(formData);
    }
});

const btnSignOut = document.querySelector("#sign-out-button");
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