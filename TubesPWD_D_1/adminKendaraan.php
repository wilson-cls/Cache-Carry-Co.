<?php
    $conn = mysqli_connect('localhost', 'root', '', 'cache_carry_co');
    require_once __DIR__ . '/admin-guard.php';

    header('Content-Type: application/json; charset=utf');

    function response($data, $statusCode = 200) {
        http_response_code($statusCode);
        echo json_encode($data);
        exit;
    }

    // Menangani upload foto kendaraan
    function uploadPhoto($file) {
        if (!isset($file) || $file['error'] === UPLOAD_ERR_NO_FILE) {
            return null;
        }

        if ($file['error'] !== UPLOAD_ERR_OK) {
            throw new Exception("Failed to upload vehicle photo.");
        }

        // Batas ukuran foto 5 MB
        if ($file['size'] > 5 * 1024 * 1024) {
            throw new Exception("Photo size must not exceed 5 MB.");
        }

        // Validasi tipe file berdasarkan MIME
        $allowedTypes = [
            'image/jpeg' => 'jpg',
            'image/png'  => 'png',
            'image/webp' => 'webp'
        ];

        $fileInfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($fileInfo, $file['tmp_name']);

        if (!isset($allowedTypes[$mimeType])) {
            throw new Exception("Only JPG, PNG, and WEBP images are allowed.");
        }

        $uploadDirectory = __DIR__ . '/images/Kendaraan/';

        if (!is_dir($uploadDirectory)) {
            if (!mkdir($uploadDirectory, 0755, true)) {
                throw new Exception("Failed to create photo directory.");
            }
        }

        // Nama file dibuat unik agar tidak menimpa foto lain
        $fileName = uniqid('vehicle_', true) . '.' . $allowedTypes[$mimeType];

        if (!move_uploaded_file(
            $file['tmp_name'],
            $uploadDirectory . $fileName
        )) {
            throw new Exception("Failed to save vehicle photo.");
        }

        return 'images/Kendaraan/' . $fileName;
    }

    try {

        // READ: Mengambil daftar kendaraan aktif
        if ($_SERVER['REQUEST_METHOD'] === 'GET') {

            $query = "SELECT id_kendaraan, id_kategori, nama, merek, kapasitas_penumpang,
                      kecepatan, tahun,deskripsi, foto, harga_jual, harga_sewa, stok_jual, stok_sewa
                      FROM kendaraan
                      WHERE status_kendaraan = 'aktif'
                      ORDER BY id_kendaraan DESC
            ";

            $result = mysqli_query($conn, $query);

            if (!$result) {
                throw new Exception("Failed to retrieve vehicle data.");
            }

            $vehicles = [];

            while ($row = mysqli_fetch_assoc($result)) {
                $vehicles[] = $row;
            }

            // Mengambil inisial admin yang sedang login
            $idPengguna = (int) $_SESSION['id_pengguna'];

            $stmtAdmin = mysqli_prepare(
                $conn,
                "SELECT nama FROM pengguna WHERE id_pengguna = ?"
            );

            mysqli_stmt_bind_param($stmtAdmin, 'i', $idPengguna);
            mysqli_stmt_execute($stmtAdmin);

            $adminResult = mysqli_stmt_get_result($stmtAdmin);
            $adminData = mysqli_fetch_assoc($adminResult);

            mysqli_stmt_close($stmtAdmin);

            $adminInitial = '-';

            if ($adminData && !empty($adminData['nama'])) {
                $adminInitial = strtoupper(
                    substr($adminData['nama'], 0, 1)
                );
            }

            response([
                'success' => true,
                'admin_initial' => $adminInitial,
                'data' => $vehicles
            ]);
        }

        // CREATE, UPDATE, DELETE menggunakan POST
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            response([
                'success' => false,
                'message' => 'Invalid request method.'
            ], 405);
        }

        $action = $_POST['action'] ?? '';

        // CREATE: Menambahkan kendaraan baru
        if ($action === 'create') {

            $nama = trim($_POST['nama'] ?? '');
            $merek = trim($_POST['merek'] ?? '');
            $idKategori = (int) ($_POST['id_kategori'] ?? 0);
            $kapasitas = trim($_POST['kapasitas_penumpang'] ?? '');
            $kecepatan = trim($_POST['kecepatan'] ?? '');
            $tahun = (int) ($_POST['tahun'] ?? 0);
            $deskripsi = trim($_POST['deskripsi'] ?? '');
            $hargaJual = $_POST['harga_jual'] ?? '';
            $hargaSewa = $_POST['harga_sewa'] ?? '';
            $stokJual = $_POST['stok_jual'] ?? '';
            $stokSewa = $_POST['stok_sewa'] ?? '';

            if (
                $nama === '' ||
                $merek === '' ||
                $idKategori <= 0 ||
                $kapasitas === '' ||
                $kecepatan === '' ||
                $tahun <= 0 ||
                $hargaJual === '' ||
                $hargaSewa === '' ||
                $stokJual === '' ||
                $stokSewa === ''
            ) {
                response([
                    'success' => false,
                    'message' => 'Please complete all required fields.'
                ], 400);
            }

            if (
                !is_numeric($hargaJual) ||
                !is_numeric($hargaSewa) ||
                !is_numeric($stokJual) ||
                !is_numeric($stokSewa) ||
                $hargaJual < 0 ||
                $hargaSewa < 0 ||
                $stokJual < 0 ||
                $stokSewa < 0
            ) {
                response([
                    'success' => false,
                    'message' => 'Price and stock values must be valid non-negative numbers.'
                ], 400);
            }

            // Memastikan kategori tersedia
            $stmtCategory = mysqli_prepare(
                $conn,
                "SELECT id_kategori FROM kategori WHERE id_kategori = ?"
            );

            mysqli_stmt_bind_param($stmtCategory, 'i', $idKategori);
            mysqli_stmt_execute($stmtCategory);

            $categoryResult = mysqli_stmt_get_result($stmtCategory);
            $categoryExists = mysqli_num_rows($categoryResult) > 0;

            mysqli_stmt_close($stmtCategory);

            if (!$categoryExists) {
                response([
                    'success' => false,
                    'message' => 'Selected category does not exist.'
                ], 400);
            }

            $foto = uploadPhoto($_FILES['foto'] ?? null);

            $query = "INSERT INTO kendaraan (
                        id_kategori,
                        nama,
                        merek,
                        kapasitas_penumpang,
                        kecepatan,
                        tahun,
                        deskripsi,
                        foto,
                        harga_jual,
                        harga_sewa,
                        stok_jual,
                        stok_sewa,
                        status_kendaraan
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif')
            ";

            $stmt = mysqli_prepare($conn, $query);

            mysqli_stmt_bind_param(
                $stmt,
                'issssissddii',
                $idKategori,
                $nama,
                $merek,
                $kapasitas,
                $kecepatan,
                $tahun,
                $deskripsi,
                $foto,
                $hargaJual,
                $hargaSewa,
                $stokJual,
                $stokSewa
            );

            if (!mysqli_stmt_execute($stmt)) {
                throw new Exception("Failed to add vehicle.");
            }

            mysqli_stmt_close($stmt);

            response([
                'success' => true,
                'message' => 'Vehicle added successfully.'
            ]);
        }

        // UPDATE: Mengubah data kendaraan
        if ($action === 'update') {

            $idKendaraan = (int) ($_POST['id_kendaraan'] ?? 0);

            if ($idKendaraan <= 0) {
                response([
                    'success' => false,
                    'message' => 'Invalid vehicle ID.'
                ], 400);
            }

            $nama = trim($_POST['nama'] ?? '');
            $merek = trim($_POST['merek'] ?? '');
            $idKategori = (int) ($_POST['id_kategori'] ?? 0);
            $kapasitas = trim($_POST['kapasitas_penumpang'] ?? '');
            $kecepatan = trim($_POST['kecepatan'] ?? '');
            $tahun = (int) ($_POST['tahun'] ?? 0);
            $deskripsi = trim($_POST['deskripsi'] ?? '');
            $hargaJual = $_POST['harga_jual'] ?? '';
            $hargaSewa = $_POST['harga_sewa'] ?? '';
            $stokJual = $_POST['stok_jual'] ?? '';
            $stokSewa = $_POST['stok_sewa'] ?? '';

            if (
                $nama === '' ||
                $merek === '' ||
                $idKategori <= 0 ||
                $kapasitas === '' ||
                $kecepatan === '' ||
                $tahun <= 0 ||
                $hargaJual === '' ||
                $hargaSewa === '' ||
                $stokJual === '' ||
                $stokSewa === ''
            ) {
                response([
                    'success' => false,
                    'message' => 'Please complete all required fields.'
                ], 400);
            }

            if (
                !is_numeric($hargaJual) ||
                !is_numeric($hargaSewa) ||
                !is_numeric($stokJual) ||
                !is_numeric($stokSewa) ||
                $hargaJual < 0 ||
                $hargaSewa < 0 ||
                $stokJual < 0 ||
                $stokSewa < 0
            ) {
                response([
                    'success' => false,
                    'message' => 'Price and stock values must be valid non-negative numbers.'
                ], 400);
            }

            $stmtCheck = mysqli_prepare(
                $conn,
                "SELECT id_kendaraan FROM kendaraan WHERE id_kendaraan = ? AND status_kendaraan = 'aktif'"
            );

            mysqli_stmt_bind_param($stmtCheck, 'i', $idKendaraan);
            mysqli_stmt_execute($stmtCheck);

            $checkResult = mysqli_stmt_get_result($stmtCheck);
            $vehicleExists = mysqli_num_rows($checkResult) > 0;

            mysqli_stmt_close($stmtCheck);

            if (!$vehicleExists) {
                response([
                    'success' => false,
                    'message' => 'Vehicle not found.'
                ], 404);
            }

            $stmtCategory = mysqli_prepare(
                $conn,
                "SELECT id_kategori FROM kategori WHERE id_kategori = ?"
            );

            mysqli_stmt_bind_param($stmtCategory, 'i', $idKategori);
            mysqli_stmt_execute($stmtCategory);

            $categoryResult = mysqli_stmt_get_result($stmtCategory);
            $categoryExists = mysqli_num_rows($categoryResult) > 0;

            mysqli_stmt_close($stmtCategory);

            if (!$categoryExists) {
                response([
                    'success' => false,
                    'message' => 'Selected category does not exist.'
                ], 400);
            }

            $newPhoto = uploadPhoto($_FILES['foto'] ?? null);

            if ($newPhoto !== null) {

                $query = "UPDATE kendaraan
                          SET
                            id_kategori = ?,
                            nama = ?,
                            merek = ?,
                            kapasitas_penumpang = ?,
                            kecepatan = ?,
                            tahun = ?,
                            deskripsi = ?,
                            foto = ?,
                            harga_jual = ?,
                            harga_sewa = ?,
                            stok_jual = ?,
                            stok_sewa = ?
                          WHERE id_kendaraan = ?
                ";

                $stmt = mysqli_prepare($conn, $query);

                mysqli_stmt_bind_param(
                    $stmt,
                    'issssissddiii',
                    $idKategori,
                    $nama,
                    $merek,
                    $kapasitas,
                    $kecepatan,
                    $tahun,
                    $deskripsi,
                    $newPhoto,
                    $hargaJual,
                    $hargaSewa,
                    $stokJual,
                    $stokSewa,
                    $idKendaraan
                );

            } else {

                $query = "UPDATE kendaraan
                          SET
                            id_kategori = ?,
                            nama = ?,
                            merek = ?,
                            kapasitas_penumpang = ?,
                            kecepatan = ?,
                            tahun = ?,
                            deskripsi = ?,
                            harga_jual = ?,
                            harga_sewa = ?,
                            stok_jual = ?,
                            stok_sewa = ?
                          WHERE id_kendaraan = ?
                ";

                $stmt = mysqli_prepare($conn, $query);

                mysqli_stmt_bind_param(
                    $stmt,
                    'issssisddiii',
                    $idKategori,
                    $nama,
                    $merek,
                    $kapasitas,
                    $kecepatan,
                    $tahun,
                    $deskripsi,
                    $hargaJual,
                    $hargaSewa,
                    $stokJual,
                    $stokSewa,
                    $idKendaraan
                );
            }

            if (!mysqli_stmt_execute($stmt)) {
                throw new Exception("Failed to update vehicle.");
            }

            mysqli_stmt_close($stmt);

            response([
                'success' => true,
                'message' => 'Vehicle updated successfully.'
            ]);
        }

        // DELETE: Hard delete atau soft delete
        if ($action === 'delete') {

            $idKendaraan = (int) ($_POST['id_kendaraan'] ?? 0);

            if ($idKendaraan <= 0) {
                response([
                    'success' => false,
                    'message' => 'Invalid vehicle ID.'
                ], 400);
            }

            $stmtCheck = mysqli_prepare(
                $conn,
                "SELECT id_kendaraan FROM kendaraan WHERE id_kendaraan = ?"
            );

            mysqli_stmt_bind_param($stmtCheck, 'i', $idKendaraan);
            mysqli_stmt_execute($stmtCheck);

            $checkResult = mysqli_stmt_get_result($stmtCheck);
            $vehicleExists = mysqli_num_rows($checkResult) > 0;

            mysqli_stmt_close($stmtCheck);

            if (!$vehicleExists) {
                response([
                    'success' => false,
                    'message' => 'Vehicle not found.'
                ], 404);
            }

            // Cek apakah kendaraan pernah masuk transaksi pembelian
            $stmtPurchase = mysqli_prepare(
                $conn,
                "SELECT COUNT(*) AS total
                FROM detail_pembelian
                WHERE id_kendaraan = ?"
            );

            mysqli_stmt_bind_param($stmtPurchase, 'i', $idKendaraan);
            mysqli_stmt_execute($stmtPurchase);

            $purchaseResult = mysqli_stmt_get_result($stmtPurchase);
            $purchaseData = mysqli_fetch_assoc($purchaseResult);

            mysqli_stmt_close($stmtPurchase);

            // Cek apakah kendaraan pernah masuk transaksi penyewaan
            $stmtRental = mysqli_prepare(
                $conn,
                "SELECT COUNT(*) AS total
                FROM detail_penyewaan
                WHERE id_kendaraan = ?"
            );

            mysqli_stmt_bind_param($stmtRental, 'i', $idKendaraan);
            mysqli_stmt_execute($stmtRental);

            $rentalResult = mysqli_stmt_get_result($stmtRental);
            $rentalData = mysqli_fetch_assoc($rentalResult);

            mysqli_stmt_close($stmtRental);

            $hasHistory =
                (int) $purchaseData['total'] > 0 ||
                (int) $rentalData['total'] > 0;

            if ($hasHistory) {

                // Soft delete: kendaraan tetap tersimpan
                // agar riwayat transaksi tidak rusak
                $stmtDelete = mysqli_prepare(
                    $conn,
                    "UPDATE kendaraan
                    SET status_kendaraan = 'nonaktif'
                    WHERE id_kendaraan = ?"
                );

                mysqli_stmt_bind_param($stmtDelete, 'i', $idKendaraan);
                $success = mysqli_stmt_execute($stmtDelete);

                mysqli_stmt_close($stmtDelete);

                if (!$success) {
                    throw new Exception("Failed to deactivate vehicle.");
                }

                response([
                    'success' => true,
                    'message' => 'Vehicle has been deactivated because it has transaction history.'
                ]);

            } else {

                // Hard delete: benar-benar menghapus dari database
                // Data keranjang terkait ikut terhapus karena FK ON DELETE CASCADE
                $stmtDelete = mysqli_prepare(
                    $conn,
                    "DELETE FROM kendaraan WHERE id_kendaraan = ?"
                );

                mysqli_stmt_bind_param($stmtDelete, 'i', $idKendaraan);
                $success = mysqli_stmt_execute($stmtDelete);

                mysqli_stmt_close($stmtDelete);

                if (!$success) {
                    throw new Exception("Failed to delete vehicle.");
                }

                response([
                    'success' => true,
                    'message' => 'Vehicle permanently deleted.'
                ]);
            }
        }

        response([
            'success' => false,
            'message' => 'Invalid action.'
        ], 400);

    } catch (Throwable $e) {

        error_log("Admin Vehicle Error: " . $e->getMessage());

        response([
            'success' => false,
            'message' => $e->getMessage()
        ], 500);
    }
?>