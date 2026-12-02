<?php
    require_once __DIR__ . '/admin-guard.php';
    $conn = mysqli_connect('localhost', 'root', '', 'cache_carry_co');
    header('Content-Type: application/json; charset=utf-8');

    // Mengambil nama admin yang sedang login
    $idPengguna = (int) $_SESSION['id_pengguna'];

    $queryAdmin = "SELECT nama FROM pengguna WHERE id_pengguna = ?";
    $stmtAdmin = mysqli_prepare($conn, $queryAdmin);

    mysqli_stmt_bind_param($stmtAdmin, 'i', $idPengguna);
    mysqli_stmt_execute($stmtAdmin);

    $resultAdmin = mysqli_stmt_get_result($stmtAdmin);
    $dataAdmin = mysqli_fetch_assoc($resultAdmin);

    mysqli_stmt_close($stmtAdmin);

    // Mengubah nama admin menjadi inisial
    $namaAdmin = $dataAdmin['nama'] ?? '';
    $adminInitial = '';

    $namaParts = explode(' ', trim($namaAdmin));

    foreach ($namaParts as $part) {
        if ($part !== '') {
            $adminInitial .= strtoupper(substr($part, 0, 1));
        }
    }

    // edit status transaksi
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // Ambil data dari JavaScript
        $idTransaksi = isset($_POST['id_transaksi'])
            ? trim($_POST['id_transaksi'])
            : "";

        $statusBaru = isset($_POST['status'])
            ? trim($_POST['status'])
            : "";

        // Validasi status
        $allowedStatuses = [
            "processed",
            "shipped",
            "done",
            "cancelled"
        ];

        if (!in_array($statusBaru, $allowedStatuses, true)) {
            http_response_code(400);

            echo json_encode([
                "success" => false,
                "message" => "Invalid transaction status."
            ]);
            exit;
        }

        // Tentukan tabel berdasarkan prefix ID transaksi
        if (preg_match('/^BUY-([1-9][0-9]*)$/', $idTransaksi, $matches)) {

            $table = "pembelian";
            $idColumn = "id_pembelian";
            $idAsli = (int) $matches[1];

        } elseif (preg_match('/^RENT-([1-9][0-9]*)$/', $idTransaksi, $matches)) {

            $table = "penyewaan";
            $idColumn = "id_penyewaan";
            $idAsli = (int) $matches[1];

        } else {

            http_response_code(400);

            echo json_encode([
                "success" => false,
                "message" => "Invalid transaction ID."
            ]);
            exit;
        }

        // Pastikan transaksi memang ada
        $sqlCheck = "SELECT $idColumn FROM $table WHERE $idColumn = ?";
        $stmtCheck = mysqli_prepare($conn, $sqlCheck);

        if (!$stmtCheck) {
            http_response_code(500);

            echo json_encode([
                "success" => false,
                "message" => "Failed to check transaction."
            ]);
            exit;
        }

        mysqli_stmt_bind_param($stmtCheck, "i", $idAsli);
        mysqli_stmt_execute($stmtCheck);

        $resultCheck = mysqli_stmt_get_result($stmtCheck);
        $transactionExists = mysqli_num_rows($resultCheck) > 0;

        mysqli_stmt_close($stmtCheck);

        if (!$transactionExists) {
            http_response_code(404);

            echo json_encode([
                "success" => false,
                "message" => "Transaction not found."
            ]);
            exit;
        }

        // Update status transaksi
        $sqlUpdate = "UPDATE $table SET status = ? WHERE $idColumn = ?";
        $stmtUpdate = mysqli_prepare($conn, $sqlUpdate);

        if (!$stmtUpdate) {
            http_response_code(500);

            echo json_encode([
                "success" => false,
                "message" => "Failed to prepare transaction update."
            ]);
            exit;
        }

        mysqli_stmt_bind_param($stmtUpdate, "si", $statusBaru, $idAsli);

        if (!mysqli_stmt_execute($stmtUpdate)) {
            mysqli_stmt_close($stmtUpdate);

            http_response_code(500);

            echo json_encode([
                "success" => false,
                "message" => "Failed to update transaction status."
            ]);
            exit;
        }

        mysqli_stmt_close($stmtUpdate);

        echo json_encode([
            "success" => true,
            "message" => "Transaction status updated successfully.",
            "status" => $statusBaru
        ]);

        exit;
    }

     // Ambil parameter dari JavaScript
    $q = isset($_GET['q'])
        ? mysqli_real_escape_string($conn, trim($_GET['q']))
        : "";

    $type = isset($_GET['type']) ? $_GET['type'] : "all";
    $status = isset($_GET['status']) ? $_GET['status'] : "all";
    $sort = isset($_GET['sort']) ? $_GET['sort'] : "date-desc";

    // Validasi filter
    $allowedTypes = ["all", "purchase", "rental"];
    $allowedStatuses = ["all", "processed", "shipped", "done", "cancelled"];
    $allowedSorts = ["date-asc", "date-desc"];

    if (!in_array($type, $allowedTypes)) {
        $type = "all";
    }

    if (!in_array($status, $allowedStatuses)) {
        $status = "all";
    }

    if (!in_array($sort, $allowedSorts)) {
        $sort = "date-desc";
    }

    // Data pembelian
    $sqlPurchase = "SELECT
            CONCAT('BUY-', p.id_pembelian) AS id_transaksi,
            p.id_pembelian AS id_asli,
            'purchase' AS tipe,
            u.nama AS customer,
            GROUP_CONCAT(DISTINCT k.nama SEPARATOR ', ') AS kendaraan,
            SUM(dp.sub_total) AS harga,
            MAX(k.foto) AS foto,
            dp.jumlah,
            p.alamat_pengiriman,
            p.tanggal_beli AS tanggal_transaksi,
            p.status
            FROM pembelian p
            JOIN pengguna u ON p.id_pengguna = u.id_pengguna
            JOIN detail_pembelian dp ON p.id_pembelian = dp.id_pembelian
            JOIN kendaraan k ON dp.id_kendaraan = k.id_kendaraan
            GROUP BY p.id_pembelian
    ";

    // Data penyewaan
    $sqlRental = "SELECT
            CONCAT('RENT-', s.id_penyewaan) AS id_transaksi,
            s.id_penyewaan AS id_asli,
            'rental' AS tipe,
            u.nama AS customer,
            GROUP_CONCAT(DISTINCT k.nama SEPARATOR ', ') AS kendaraan,
            SUM(ds.sub_total) AS harga,
            MAX(k.foto) AS foto,
            ds.jumlah,
            s.alamat_pengiriman,
            s.tanggal_sewa AS tanggal_transaksi,
            s.status
            FROM penyewaan s
            JOIN pengguna u ON s.id_pengguna = u.id_pengguna
            JOIN detail_penyewaan ds ON s.id_penyewaan = ds.id_penyewaan
            JOIN kendaraan k ON ds.id_kendaraan = k.id_kendaraan
            GROUP BY s.id_penyewaan
    ";

    // Gabungkan pembelian dan penyewaan
    $sql = "SELECT * FROM (
            ($sqlPurchase)
            UNION ALL
            ($sqlRental)
        ) AS transaksi
        WHERE 1=1
    ";

    // Filter tipe
    if ($type !== "all") {
        $sql .= " AND tipe = '$type'";
    }

    // Filter status
    if ($status !== "all") {
        $sql .= " AND status = '$status'";
    }

    // Search ID transaksi, customer, dan kendaraan
    if ($q !== "") {
        $sql .= " AND (
            id_transaksi LIKE '%$q%'
            OR customer LIKE '%$q%'
            OR kendaraan LIKE '%$q%'
        )";
    }

    // Sorting tanggal
    if ($sort === "date-asc") {
        $sql .= " ORDER BY tanggal_transaksi ASC";
    } else {
        $sql .= " ORDER BY tanggal_transaksi DESC";
    }

    // Eksekusi query
    $query = mysqli_query($conn, $sql);

    if (!$query) {
        http_response_code(500);

        echo json_encode([
            "success" => false,
            "message" => "Failed to retrieve transactions."
        ]);

        exit;
    }

    // Susun data untuk dikirim ke JavaScript
    $data = [];

    while ($row = mysqli_fetch_assoc($query)) {
        $row['harga'] = formatRupiah($row['harga']);

        $row['tipe'] = ($row['tipe'] === "purchase")
            ? "Purchase"
            : "Rental";

        $row['tanggal_transaksi'] = date("d M Y", strtotime($row['tanggal_transaksi']));

        $data[] = $row;
    }

    echo json_encode([
        "success" => true,
        "admin_initial" => $adminInitial,
        "data" => $data
    ]);

?>