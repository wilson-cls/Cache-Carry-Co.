(function (window) {
  "use strict";

  // Konfigurasi Titik Hub Asal & Kecepatan Default per Kategori Kendaraan
  var CATEGORY_CONFIG = {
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

  var trackMapInstance = null;
  var trackLayerGroup = null;

  // Amankan teks agar valid saat disisipkan ke popup pada dokumen XHTML
  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Hitung jarak garis lurus (km) antara dua koordinat menggunakan rumus Haversine
  function hitungJarakKm(lat1, lng1, lat2, lng2) {
    var R = 6371;
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLng = (lng2 - lng1) * Math.PI / 180;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Pilih hub terdekat dari daftar kategori berdasarkan jarak ke titik tujuan
  function pilihHubTerdekat(vehicleCategory, destLat, destLng) {
    var cfg = CATEGORY_CONFIG[vehicleCategory] || CATEGORY_CONFIG.Darat;
    var nearest = cfg.hubs[0];
    var minDistance = hitungJarakKm(nearest.lat, nearest.lng, destLat, destLng);

    for (var i = 1; i < cfg.hubs.length; i++) {
      var dist = hitungJarakKm(cfg.hubs[i].lat, cfg.hubs[i].lng, destLat, destLng);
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

  // Format estimasi waktu tiba (ETA) dari jarak & kecepatan default kategori
  function formatEta(distanceKm, speedKmh) {
    var totalMinutes = Math.max(1, Math.round((distanceKm / speedKmh) * 60));
    if (totalMinutes < 60) {
      return totalMinutes + " min(s)";
    }
    var hours = Math.floor(totalMinutes / 60);
    var mins = totalMinutes % 60;
    if (hours < 24) {
      return hours + " hr " + (mins > 0 ? mins + " min" : "");
    }
    var days = Math.floor(hours / 24);
    var remHours = hours % 24;
    return days + " day(s) " + (remHours > 0 ? remHours + " hr" : "");
  }

  // Buat peta Leaflet dengan attribution yang aman untuk aturan XML XHTML
  function createXmlSafeMap(elementId, centerLatLng, zoom) {
    var map = L.map(elementId, {
      attributionControl: false
    }).setView(centerLatLng, zoom);

    L.control.attribution({
      prefix: "Leaflet"
    }).addTo(map);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors"
    }).addTo(map);

    return map;
  }

  // Buat ikon marker kustom untuk Titik A (Asal) dan Titik B (Tujuan)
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

  // Inisialisasi fitur Geolocation Pinpoint di halaman Checkout
  function initCheckoutPinpoint(options) {
    var mapEl = document.getElementById(options.mapId);
    var btnEl = document.getElementById(options.btnId);
    var statusEl = document.getElementById(options.statusId);
    var coordsEl = document.getElementById(options.coordsId);
    var onChange = typeof options.onChange === "function" ? options.onChange : function () {};

    var checkoutMap = null;
    var checkoutMarker = null;

    function updateCoords(lat, lng, statusMessage, zoomLevel) {
      var fixedLat = Number(Number(lat).toFixed(7));
      var fixedLng = Number(Number(lng).toFixed(7));

      onChange(fixedLat, fixedLng);

      if (statusEl && statusMessage) {
        statusEl.className = "pinpoint-status is-success";
        statusEl.textContent = statusMessage;
      }

      if (coordsEl) {
        coordsEl.innerHTML =
          "Selected Coordinates: <strong>" +
          fixedLat.toFixed(6) +
          ", " +
          fixedLng.toFixed(6) +
          "</strong>";
      }

      if (checkoutMap) {
        if (checkoutMarker) {
          checkoutMarker.setLatLng([fixedLat, fixedLng]);
        } else {
          checkoutMarker = L.marker([fixedLat, fixedLng], {
            draggable: true
          }).addTo(checkoutMap);

          checkoutMarker.on("dragend", function (e) {
            var pos = e.target.getLatLng();
            updateCoords(
              pos.lat,
              pos.lng,
              "Delivery pinpoint adjusted by dragging marker."
            );
          });
        }

        checkoutMarker
          .bindPopup(
            "<strong>Delivery Pinpoint</strong><br />" +
              fixedLat.toFixed(5) +
              ", " +
              fixedLng.toFixed(5)
          )
          .openPopup();

        if (zoomLevel) {
          checkoutMap.setView([fixedLat, fixedLng], zoomLevel);
        }
      }
    }

    if (mapEl) {
      if (typeof L === "undefined") {
        if (statusEl) {
          statusEl.className = "pinpoint-status is-error";
          statusEl.textContent =
            "Map library could not be loaded (offline). You can still place your order without pinpoint.";
        }
      } else {
        try {
          checkoutMap = createXmlSafeMap(options.mapId, [-6.2088, 106.8456], 11);
        } catch (err) {
          console.error("Map init error:", err);
        }
      }
    }

    if (btnEl) {
      btnEl.addEventListener("click", function () {
        if (!navigator.geolocation) {
          if (statusEl) {
            statusEl.className = "pinpoint-status is-error";
            statusEl.textContent = "Your browser does not support Geolocation.";
          }
          return;
        }

        var originalText = btnEl.textContent;
        btnEl.disabled = true;
        btnEl.textContent = "Detecting GPS...";

        if (statusEl) {
          statusEl.className = "pinpoint-status";
          statusEl.textContent = "Requesting GPS permission from your browser...";
        }

        navigator.geolocation.getCurrentPosition(
          function (position) {
            btnEl.disabled = false;
            btnEl.textContent = originalText;

            updateCoords(
              position.coords.latitude,
              position.coords.longitude,
              "Current GPS location detected! Drag the pin if you need to adjust.",
              15
            );
          },
          function (error) {
            btnEl.disabled = false;
            btnEl.textContent = originalText;

            if (statusEl) {
              statusEl.className = "pinpoint-status is-error";
              if (error.code === error.PERMISSION_DENIED) {
                statusEl.textContent =
                  "Location permission denied. Please allow location access or continue without pinpoint.";
              } else if (error.code === error.POSITION_UNAVAILABLE) {
                statusEl.textContent =
                  "Device location is unavailable. You can continue without pinpoint.";
              } else {
                statusEl.textContent =
                  "Location request timed out. Please try again or continue without pinpoint.";
              }
            }
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
          }
        );
      });
    }
  }

  // Render peta rute Titik A (Asal) ke Titik B (Tujuan) di pop-up Garage
  function renderTrackingMap(options) {
    if (typeof L === "undefined") {
      return false;
    }

    var mapId = options.mapId;
    var hub = options.hub;
    var destLat = options.destLat;
    var destLng = options.destLng;
    var destLabel = options.destLabel || "Destination";

    setTimeout(function () {
      var pointA = [hub.lat, hub.lng];
      var pointB = [destLat, destLng];

      if (!trackMapInstance) {
        trackMapInstance = createXmlSafeMap(mapId, pointB, 12);
        trackLayerGroup = L.layerGroup().addTo(trackMapInstance);
      } else {
        trackLayerGroup.clearLayers();
        trackMapInstance.setView(pointB, 12);
      }

      trackMapInstance.invalidateSize();

      // Pinpoint A: Lokasi Pengantaran (Origin Hub)
      L.marker(pointA, { icon: createPinIcon("A", "pin-origin") })
        .addTo(trackLayerGroup)
        .bindTooltip("Asal: " + hub.name, {
          permanent: true,
          direction: "top",
          className: "pin-label"
        })
        .bindPopup(
          "<strong>Titik A — Lokasi Pengantaran</strong><br />" +
          escapeXml(hub.name) + "<br />" +
          hub.lat.toFixed(5) + ", " + hub.lng.toFixed(5)
        );

      // Pinpoint B: Lokasi Tujuan (Pinpoint Pembeli)
      L.marker(pointB, { icon: createPinIcon("B", "pin-dest") })
        .addTo(trackLayerGroup)
        .bindTooltip("Tujuan: " + destLabel, {
          permanent: true,
          direction: "top",
          className: "pin-label"
        })
        .bindPopup(
          "<strong>Titik B — Lokasi Tujuan</strong><br />" +
          escapeXml(destLabel) + "<br />" +
          destLat.toFixed(5) + ", " + destLng.toFixed(5)
        );

      // Garis rute tebal dari Titik A ke Titik B
      L.polyline([pointA, pointB], {
        color: "#FCA311",
        weight: 6,
        opacity: 0.95
      }).addTo(trackLayerGroup);

      var bounds = L.latLngBounds([pointA, pointB]);
      trackMapInstance.fitBounds(bounds, { padding: [65, 65], maxZoom: 15 });
    }, 100);

    return true;
  }

  // Sesuaikan ukuran peta pelacakan saat keluar/masuk mode Full Map
  function invalidateTrackingMap() {
    if (trackMapInstance) {
      setTimeout(function () {
        trackMapInstance.invalidateSize();
      }, 100);
    }
  }

  window.CacheCarryGeo = {
    CATEGORY_CONFIG: CATEGORY_CONFIG,
    escapeXml: escapeXml,
    hitungJarakKm: hitungJarakKm,
    pilihHubTerdekat: pilihHubTerdekat,
    formatEta: formatEta,
    initCheckoutPinpoint: initCheckoutPinpoint,
    renderTrackingMap: renderTrackingMap,
    invalidateTrackingMap: invalidateTrackingMap
  };
})(window);