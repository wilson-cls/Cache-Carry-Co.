document.addEventListener("DOMContentLoaded", function () {
    const tabButtons = document.querySelectorAll(".tab-btn");
    const cardsContainer = document.getElementById("cards-container");

    let currentCategory = "orders";
    let trackMap = null;
    let trackLayerGroup = null;

    // Titik Hub & Kecepatan Default per Kategori (Darat, Laut, Udara)
    const CATEGORY_CONFIG = {
        Darat: {
            speedKmh: 60,
            hubs: [
                { name: "Jakarta Land Logistics Hub", lat: -6.1754, lng: 106.8272 },
                { name: "Surabaya Land Fleet Depot", lat: -7.2575, lng: 112.7521 },
                { name: "Yogyakarta Central Garage", lat: -7.7956, lng: 110.3695 }
            ]
        },
        Laut: {
            speedKmh: 35,
            hubs: [
                { name: "Tanjung Priok Maritime Port", lat: -6.1045, lng: 106.8806 },
                { name: "Tanjung Perak Naval Dock", lat: -7.2008, lng: 112.7351 },
                { name: "Makassar Sea Terminal", lat: -5.1135, lng: 119.4092 }
            ]
        },
        Udara: {
            speedKmh: 500,
            hubs: [
                { name: "Soekarno-Hatta Air Cargo Hub", lat: -6.1256, lng: 106.6559 },
                { name: "Juanda Air Hangar", lat: -7.3798, lng: 112.7868 },
                { name: "Ngurah Rai Aviation Base", lat: -8.7482, lng: 115.1672 }
            ]
        }
    };

    function formatCurrency(amount){
        var angka = Math.max(0, Math.round(Number(amount) || 0));
        return 'IDR ' + angka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    // Amankan teks agar valid saat disisipkan ke popup di dokumen XHTML
    function escapeXml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    // Hitung jarak lurus (km) antara dua koordinat menggunakan rumus Haversine
    function hitungJarakKm(lat1, lng1, lat2, lng2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    // Cari hub terdekat sesuai kategori kendaraan
    function pilihHubTerdekat(vehicleCategory, destLat, destLng) {
        const cfg = CATEGORY_CONFIG[vehicleCategory] || CATEGORY_CONFIG.Darat;
        let nearest = cfg.hubs[0];
        let minDistance = hitungJarakKm(nearest.lat, nearest.lng, destLat, destLng);

        for (let i = 1; i < cfg.hubs.length; i++) {
            const dist = hitungJarakKm(cfg.hubs[i].lat, cfg.hubs[i].lng, destLat, destLng);
            if (dist < minDistance) {
                minDistance = dist;
                nearest = cfg.hubs[i];
            }
        }

        return {
            hub: nearest,
            distanceKm: minDistance,
            speedKmh: cfg.speedKmh
        };
    }

    // Format durasi ETA dari jarak & kecepatan default kategori (tanpa waktu loading tambahan)
    function formatEta(distanceKm, speedKmh) {
        const totalMinutes = Math.max(1, Math.round((distanceKm / speedKmh) * 60));
        if (totalMinutes < 60) {
            return totalMinutes + " min(s)";
        }
        const hours = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        if (hours < 24) {
            return hours + " hr " + (mins > 0 ? mins + " min" : "");
        }
        const days = Math.floor(hours / 24);
        const remHours = hours % 24;
        return days + " day(s) " + (remHours > 0 ? remHours + " hr" : "");
    }

    // Buat ikon pinpoint berbeda untuk Lokasi Pengantaran (A) dan Lokasi Tujuan (B)
    function createPinIcon(letter, variantClass) {
        return L.divIcon({
            className: "",
            html: '<div class="custom-map-pin ' + variantClass + '"><span>' + letter + "</span></div>",
            iconSize: [28, 28],
            iconAnchor: [14, 28],
            popupAnchor: [0, -28],
            tooltipAnchor: [0, -28]
        });
    }

    // Buka modal Track Order & Track Rental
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

        if (!modal) return;

        // Pastikan mode Full Map selalu reset saat modal baru dibuka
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
        const routeInfo = pilihHubTerdekat(kategori, destLat, destLng);

        originEl.textContent = routeInfo.hub.name;
        destCoordsEl.textContent = destLat.toFixed(5) + ", " + destLng.toFixed(5);
        distanceEl.textContent = routeInfo.distanceKm.toFixed(2) + " km";
        etaEl.textContent =
            formatEta(routeInfo.distanceKm, routeInfo.speedKmh) +
            " (" + routeInfo.speedKmh + " km/h)";

        noPinpointEl.style.display = "none";
        mapWrapperEl.style.display = "block";
        modal.style.display = "flex";

        if (typeof L === "undefined") {
            noPinpointEl.textContent = "Map library could not be loaded (offline).";
            noPinpointEl.style.display = "block";
            mapWrapperEl.style.display = "none";
            return;
        }

        // Gunakan ulang 1 instance peta dengan attribution valid XML agar marker & garis rute selalu ter-render
        setTimeout(function () {
            const pointA = [routeInfo.hub.lat, routeInfo.hub.lng];
            const pointB = [destLat, destLng];

            if (!trackMap) {
                trackMap = L.map("track-map", {
                    attributionControl: false
                }).setView(pointB, 12);

                L.control.attribution({
                    prefix: "Leaflet"
                }).addTo(trackMap);

                L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                    maxZoom: 19,
                    attribution: "© OpenStreetMap contributors"
                }).addTo(trackMap);

                trackLayerGroup = L.layerGroup().addTo(trackMap);
            } else {
                trackLayerGroup.clearLayers();
                trackMap.setView(pointB, 12);
            }

            // Hitung ulang ukuran kontainer peta setelah modal tampil
            trackMap.invalidateSize();

            // Pinpoint A: Lokasi Pengantaran (Origin Hub)
            L.marker(pointA, { icon: createPinIcon("A", "pin-origin") })
                .addTo(trackLayerGroup)
                .bindTooltip("Asal: " + routeInfo.hub.name, {
                    permanent: true,
                    direction: "top",
                    className: "pin-label"
                })
                .bindPopup(
                    "<strong>Titik A — Lokasi Pengantaran</strong><br />" +
                    escapeXml(routeInfo.hub.name) + "<br />" +
                    routeInfo.hub.lat.toFixed(5) + ", " + routeInfo.hub.lng.toFixed(5)
                );

            // Pinpoint B: Lokasi Tujuan (Pinpoint Pembeli)
            L.marker(pointB, { icon: createPinIcon("B", "pin-dest") })
                .addTo(trackLayerGroup)
                .bindTooltip("Tujuan: " + (item.location || "Destination"), {
                    permanent: true,
                    direction: "top",
                    className: "pin-label"
                })
                .bindPopup(
                    "<strong>Titik B — Lokasi Tujuan</strong><br />" +
                    escapeXml(item.location || "Delivery Pinpoint") + "<br />" +
                    destLat.toFixed(5) + ", " + destLng.toFixed(5)
                );

            // Garis tebal menghubungkan Titik A (Pengantaran) ke Titik B (Tujuan)
            L.polyline([pointA, pointB], {
                color: "#FCA311",
                weight: 6,
                opacity: 0.95
            }).addTo(trackLayerGroup);

            const bounds = L.latLngBounds([pointA, pointB]);
            trackMap.fitBounds(bounds, { padding: [65, 65], maxZoom: 15 });
        }, 100);
    }

    // Event tutup modal & tombol Full Map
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
            if (trackMap) {
                setTimeout(function () {
                    trackMap.invalidateSize();
                }, 100);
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