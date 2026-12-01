document.addEventListener("DOMContentLoaded", function () {
    const tabButtons = document.querySelectorAll(".tab-btn");
    const cardsContainer = document.getElementById("cards-container");

    let currentCategory = "orders";

    function formatCurrency(amount){
        var angka = Math.max(0, Math.round(Number(amount) || 0));
        return 'IDR ' + angka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    // Buka jendela pop-up Track Order & Track Rental menggunakan modul geolocation.js
    function openTrackModal(item) {
        const modal = document.getElementById("trackModal");
        const titleEl = document.getElementById("trackModalTitle");
        const subtitleEl = document.getElementById("trackModalSubtitle");
        const originEl = document.getElementById("trackOriginName");
        const destCoordsEl = document.getElementById("trackDestCoords");
        const distanceEl = document.getElementById("trackDistance");
        const etaEl = document.getElementById("trackEta");
        const noPinpointEl = document.getElementById("trackNoPinpointMsg");
        const mapWrapperEl = document.getElementById("trackMapWrapper");
        const fullMapBtn = document.getElementById("toggleFullMapBtn");

        if (!modal || !window.CacheCarryGeo) return;

        // Pastikan mode Full Map selalu reset saat jendela pop-up baru dibuka
        if (mapWrapperEl) {
            mapWrapperEl.classList.remove("is-fullscreen");
        }
        if (fullMapBtn) {
            fullMapBtn.textContent = "Full Map";
        }

        const jenisLabel = item.category === "rentals" ? "Rental Tracking" : "Order Tracking";
        const kategori = item.vehicle_category || "Darat";

        titleEl.textContent = jenisLabel + " - " + item.name;
        subtitleEl.textContent =
            "Category: " + kategori +
            " | Status: " + item.status +
            " | Destination: " + (item.location || "-");

        const hasPinpoint =
            item.latitude !== null &&
            item.longitude !== null &&
            !isNaN(Number(item.latitude)) &&
            !isNaN(Number(item.longitude));

        if (!hasPinpoint) {
            originEl.textContent = "-";
            destCoordsEl.textContent = "Not set";
            distanceEl.textContent = "-";
            etaEl.textContent = "-";
            noPinpointEl.style.display = "block";
            mapWrapperEl.style.display = "none";
            modal.style.display = "flex";
            return;
        }

        const destLat = Number(item.latitude);
        const destLng = Number(item.longitude);
        const routeInfo = window.CacheCarryGeo.pilihHubTerdekat(kategori, destLat, destLng);

        originEl.textContent = routeInfo.hub.name;
        destCoordsEl.textContent = destLat.toFixed(5) + ", " + destLng.toFixed(5);
        distanceEl.textContent = routeInfo.distanceKm.toFixed(2) + " km";
        etaEl.textContent =
            window.CacheCarryGeo.formatEta(routeInfo.distanceKm, routeInfo.speedKmh) +
            " (" + routeInfo.speedKmh + " km/h)";

        noPinpointEl.style.display = "none";
        mapWrapperEl.style.display = "block";
        modal.style.display = "flex";

        const mapReady = window.CacheCarryGeo.renderTrackingMap({
            mapId: "track-map",
            hub: routeInfo.hub,
            destLat: destLat,
            destLng: destLng,
            destLabel: item.location || "Destination"
        });

        if (!mapReady) {
            noPinpointEl.textContent = "Map library could not be loaded (offline).";
            noPinpointEl.style.display = "block";
            mapWrapperEl.style.display = "none";
        }
    }

    // Event tutup jendela pop-up & tombol Full Map
    const closeTrackModalBtn = document.getElementById("closeTrackModalBtn");
    const trackModal = document.getElementById("trackModal");
    const toggleFullMapBtn = document.getElementById("toggleFullMapBtn");
    const trackMapWrapper = document.getElementById("trackMapWrapper");

    if (closeTrackModalBtn && trackModal) {
        closeTrackModalBtn.addEventListener("click", function () {
            if (trackMapWrapper) {
                trackMapWrapper.classList.remove("is-fullscreen");
            }
            trackModal.style.display = "none";
        });

        trackModal.addEventListener("click", function (e) {
            if (e.target === trackModal) {
                if (trackMapWrapper) {
                    trackMapWrapper.classList.remove("is-fullscreen");
                }
                trackModal.style.display = "none";
            }
        });
    }

    if (toggleFullMapBtn && trackMapWrapper) {
        toggleFullMapBtn.addEventListener("click", function () {
            const isFull = trackMapWrapper.classList.toggle("is-fullscreen");
            toggleFullMapBtn.textContent = isFull ? "Exit Full Map" : "Full Map";
            if (window.CacheCarryGeo) {
                window.CacheCarryGeo.invalidateTrackingMap();
            }
        });
    }
    
    // Fungsi Untuk order Ulang
    function handleReorder(buttonEl, idKendaraan, mode) {
        const originalText = buttonEl.textContent;
        buttonEl.disabled = true;
        buttonEl.textContent = "Processing...";

        fetch("../TubesPWD_D_1/garage.php", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                action: "reorder",
                id_kendaraan: idKendaraan,
                mode: mode
            })
        })
            .then(response => response.json())
            .then(result => {
                if (result.success) {
                    window.location.href = result.redirect || "cart.xhtml";
                } else {
                    alert(result.message || "Failed to add item to the cart.");
                    buttonEl.disabled = false;
                    buttonEl.textContent = originalText;
                }
            })
            .catch(error => {
                console.error("Reorder error:", error);
                alert("There was a connection error to the server.");
                buttonEl.disabled = false;
                buttonEl.textContent = originalText;
            });
    }

    function loadTransactions() {
        cardsContainer.innerHTML = '<p class="loading-text">Loading Data</p>';

        fetch(`../TubesPWD_D_1/garage.php?category=${encodeURIComponent(currentCategory)}`, {
            credentials: "same-origin"
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error("HTTP error! Status: " + response.status);
                }
                return response.json();
            })
            .then(data => {
                renderCards(data);
            })
            .catch(error => {
                console.error("Error:", error);
                cardsContainer.innerHTML = '<p class="loading-text">Failed to load data from the server.</p>';
            });
    }

    function getStatusBadgeClass(status) {
        const s = String(status || "").trim().toLowerCase();
        if (s === "done") return "badge-done";
        if (s === "shipped") return "badge-shipped";
        if (s === "cancelled") return "badge-cancelled";
        return "badge-processed";
    }

    function renderCards(items) {
        if (!Array.isArray(items) || items.length === 0) {
            cardsContainer.innerHTML = '<p class="loading-text">No data.</p>';
            return;
        }

        cardsContainer.innerHTML = "";

        items.forEach(item => {
            const card = document.createElement("div");
            card.className = "order-card";

            const imgTag = item.image_url ? `<img src="${item.image_url}" alt="${item.name}" />` : "";

            let tagPillHtml = "";
            if (item.category === "history") {
                tagPillHtml = `<span class="tag-pill">${item.transaction_type}</span>`;
            }

            // [DIUBAH] Ambil class warna sesuai status transaksi
            const badgeClass = getStatusBadgeClass(item.status);

            let rightActionHtml = "";
            if (item.category === "orders") {
                rightActionHtml = `
                    <span class="badge ${badgeClass}">${item.status}</span>
                    <p class="price">${formatCurrency(item.price)}</p>
                    <button type="button" class="btn-garage track-btn">Track Order</button>
                `;
            } else if (item.category === "rentals") {
                rightActionHtml = `
                    <span class="badge ${badgeClass}">${item.status}</span>
                    <p class="price">${formatCurrency(item.price)}</p>
                    <button type="button" class="btn-garage track-btn">Track Rental</button>
                `;
            } else if (item.category === "history") {
                const isBuy = item.transaction_type === "Purchased";
                const btnLabel = isBuy ? "Buy Again" : "Rent Again";
                const mode = isBuy ? "buy" : "rent";

                rightActionHtml = `
                    <span class="badge ${badgeClass}">${item.status}</span>
                    <button type="button" class="btn-garage reorder-btn" data-id="${item.id_kendaraan}" data-mode="${mode}">${btnLabel}</button>
                `;
            }

            card.innerHTML = `
                <div class="card-img">${imgTag}</div>
                <div class="card-info">
                    <div class="info-top">
                        <h4>${item.name}</h4>
                        <span class="location">${item.location}</span>
                    </div>
                    <div class="info-bottom">
                        ${tagPillHtml}
                        <p class="order-time">Order Time : ${item.formatted_date}</p>
                    </div>
                </div>
                <div class="card-action">
                    ${rightActionHtml}
                </div>
            `;

            // Pasang event klik tombol Track Order / Track Rental
            const trackBtn = card.querySelector(".track-btn");
            if (trackBtn) {
                trackBtn.addEventListener("click", function () {
                    openTrackModal(item);
                });
            }

            // Pasang event klik khusus tombol Buy Again / Rent Again
            const reorderBtn = card.querySelector(".reorder-btn");
            if (reorderBtn) {
                reorderBtn.addEventListener("click", function () {
                    const idKendaraan = parseInt(this.getAttribute("data-id"), 10);
                    const mode = this.getAttribute("data-mode");
                    handleReorder(this, idKendaraan, mode);
                });
            }

            cardsContainer.appendChild(card);
        });
    }

    // Interaksi klik tab filter
    tabButtons.forEach(button => {
        button.addEventListener("click", function () {
            tabButtons.forEach(btn => btn.classList.remove("active"));
            this.classList.add("active");

            currentCategory = this.getAttribute("data-filter");
            loadTransactions();
        });
    });

    // Panggilan pertama saat halaman dimuat
    loadTransactions();
});