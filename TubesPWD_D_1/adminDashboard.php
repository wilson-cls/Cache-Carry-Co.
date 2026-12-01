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


    // Menghitung transaksi Processing
    $queryProcessing = "SELECT
            (SELECT COUNT(*) FROM pembelian WHERE status = 'processed')
            +
            (SELECT COUNT(*) FROM penyewaan WHERE status = 'processed')
            AS total
    ";

    $resultProcessing = mysqli_query($conn, $queryProcessing);
    $totalProcessing = mysqli_fetch_assoc($resultProcessing)['total'];


    // Menghitung transaksi Shipped
    $queryShipped = "SELECT
            (SELECT COUNT(*) FROM pembelian WHERE status = 'shipped')
            +
            (SELECT COUNT(*) FROM penyewaan WHERE status = 'shipped')
            AS total
    ";

    $resultShipped = mysqli_query($conn, $queryShipped);
    $totalShipped = mysqli_fetch_assoc($resultShipped)['total'];


    // Menghitung Active Rentals
    $queryActiveRentals = "SELECT COUNT(*) AS total 
                           FROM penyewaan
                           WHERE status IN ('processed', 'shipped')
    ";

    $resultActiveRentals = mysqli_query($conn, $queryActiveRentals);
    $totalActiveRentals = mysqli_fetch_assoc($resultActiveRentals)['total'];


    // Menghitung transaksi Completed
    $queryCompleted = "SELECT
            (SELECT COUNT(*) FROM pembelian WHERE status = 'done')
            +
            (SELECT COUNT(*) FROM penyewaan WHERE status = 'done')
            AS total
    ";

    $resultCompleted = mysqli_query($conn, $queryCompleted);
    $totalCompleted = mysqli_fetch_assoc($resultCompleted)['total'];

    // Mengambil 5 transaksi pembelian terbaru
    $queryPembelianTerbaru = "SELECT 
                              CONCAT('BUY-', p.id_pembelian) AS id_transaksi,
                              pg.nama AS nama_pelanggan,
                              GROUP_CONCAT(k.nama SEPARATOR ', ') AS kendaraan,
                              'Purchase' AS tipe, p.status, p.tanggal_beli AS tanggal
                              FROM pembelian p
                              JOIN pengguna pg
                                ON p.id_pengguna = pg.id_pengguna
                              JOIN detail_pembelian dp
                                ON p.id_pembelian = dp.id_pembelian
                              JOIN kendaraan k
                                ON dp.id_kendaraan = k.id_kendaraan
                              GROUP BY p.id_pembelian
    ";

    // Mengambil 5 transaksi penyewaan terbaru
    $queryPenyewaanTerbaru = "SELECT 
                              CONCAT('RENT-', s.id_penyewaan) AS id_transaksi,
                              pg.nama AS nama_pelanggan,
                              GROUP_CONCAT(k.nama SEPARATOR ', ') AS kendaraan,
                              'Rental' AS tipe, s.status, s.tanggal_sewa AS tanggal
                              FROM penyewaan s
                              JOIN pengguna pg
                                ON s.id_pengguna = pg.id_pengguna
                             JOIN detail_penyewaan ds
                                ON s.id_penyewaan = ds.id_penyewaan
                             JOIN kendaraan k
                                ON ds.id_kendaraan = k.id_kendaraan
                             GROUP BY s.id_penyewaan
    ";

    // Menggabungkan kedua jenis transaksi
    $queryTransaksi = "($queryPembelianTerbaru) UNION ALL ($queryPenyewaanTerbaru) ORDER BY tanggal DESC LIMIT 5";

    $resultTransaksi = mysqli_query($conn, $queryTransaksi);

    if (!$resultTransaksi) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to retrieve recent transactions.'
        ]);
        exit;
    }

    $transaksi = [];

    while ($row = mysqli_fetch_assoc($resultTransaksi)) {
        $transaksi[] = $row;
    }

    // Mengirim seluruh data dashboard
    echo json_encode([
        'success' => true,
        'admin_initial' => $adminInitial,
        'statistics' => [
            'total_processing' => (int) $totalProcessing,
            'total_shipped' => (int) $totalShipped,
            'total_active_rentals' => (int) $totalActiveRentals,
            'total_completed' => (int) $totalCompleted
        ],
        'transactions' => $transaksi
    ]);
?>