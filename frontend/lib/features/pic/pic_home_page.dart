import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../data/services/pic_service.dart';
import '../../providers/auth_provider.dart';

class PicHomePage extends StatefulWidget {
  const PicHomePage({super.key});

  @override
  State<PicHomePage> createState() => _PicHomePageState();
}

class _PicHomePageState extends State<PicHomePage> {
  final _service = PicService();
  final _picker = ImagePicker();

  Future<OmprengScanResult?> _pickAndScanOmpreng(BuildContext ctx) async {
    final source = await showModalBottomSheet<ImageSource>(
      context: ctx,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sCtx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Panduan Foto Ompreng',
                style: AppTextStyles.titleSmall.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              const _ScanPhotoHint(),
              const SizedBox(height: 8),
              ListTile(
                leading: const Icon(Icons.camera_alt_rounded),
                title: const Text('Ambil Foto dari Kamera'),
                onTap: () => Navigator.pop(sCtx, ImageSource.camera),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_rounded),
                title: const Text('Pilih Foto dari Galeri'),
                onTap: () => Navigator.pop(sCtx, ImageSource.gallery),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null) return null;

    final picked = await _picker.pickImage(
      source: source,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (picked == null) return null;

    final bytes = await picked.readAsBytes();
    final res = await _service.scanOmprengImage(
      bytes,
      filename: picked.name.isNotEmpty ? picked.name : 'ompreng.jpg',
    );
    if (!res.success || res.data == null) {
      _showSnack(
        res.message.isNotEmpty
            ? res.message
            : 'Gagal memindai foto ompreng.',
        error: true,
      );
      return null;
    }
    return res.data;
  }

  int _tabIndex = 0;
  bool _loading = true;
  String? _error;

  Map<String, dynamic>? _dashboard;
  OmprengLogItem? _todayLog;
  PicSummary _summary30d = const PicSummary(
    totalReceived: 0,
    totalReturned: 0,
    totalDamaged: 0,
    totalMissing: 0,
  );
  List<OmprengLogItem> _logs = const [];
  List<Map<String, dynamic>> _allergyStudents = const [];
  List<Map<String, dynamic>> _incidents = const [];

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    final results = await Future.wait([
      _service.getDashboard(),
      _service.getOmprengLogs(),
      _service.getSchoolAllergies(),
      _service.getIncidents(),
    ]);

    if (!mounted) return;

    final dashRes = results[0] as dynamic;
    final logsRes = results[1] as dynamic;
    final allergyRes = results[2] as dynamic;
    final incRes = results[3] as dynamic;

    if (!dashRes.success && dashRes.message != null) {
      setState(() {
        _error = dashRes.message as String;
        _loading = false;
      });
      return;
    }

    final dashData = dashRes.data as Map<String, dynamic>?;
    final rawToday = dashData?['today_ompreng'] as Map<String, dynamic>?;
    final rawSum = dashData?['summary_30d'] as Map<String, dynamic>?;

    final rawLogsData = logsRes.data as Map<String, dynamic>?;
    final rawRecords = rawLogsData?['records'] as List<dynamic>? ?? const [];

    setState(() {
      _dashboard = dashData;
      _todayLog = rawToday != null ? OmprengLogItem.fromJson(rawToday) : null;
      _summary30d = rawSum != null
          ? PicSummary.fromJson(rawSum)
          : const PicSummary(
              totalReceived: 0,
              totalReturned: 0,
              totalDamaged: 0,
              totalMissing: 0,
            );
      _logs = rawRecords
          .map((e) => OmprengLogItem.fromJson(e as Map<String, dynamic>))
          .toList();
      _allergyStudents =
          (allergyRes.data as List<Map<String, dynamic>>?) ?? const [];
      _incidents = (incRes.data as List<Map<String, dynamic>>?) ?? const [];
      _loading = false;
    });
  }

  void _showSnack(String msg, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: error ? AppColors.error : AppColors.primary,
      ),
    );
  }

  Future<void> _openReceiveSheet() async {
    final countCtrl = TextEditingController(
      text: _todayLog != null ? _todayLog!.receivedCount.toString() : '',
    );
    final notesCtrl = TextEditingController(
      text: _todayLog?.receivedNotes ?? '',
    );
    String condition = _todayLog?.foodCondition ?? 'BAIK';
    bool saving = false;
    bool scanning = false;
    OmprengScanResult? scanResult;

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Catat Ompreng Datang',
                  style: AppTextStyles.titleMedium.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Hitung dengan AI dari foto atau masukkan jumlah ompreng secara manual.',
                  style: AppTextStyles.bodySmall.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 12),
                const _ScanPhotoHint(),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: (scanning || saving)
                        ? null
                        : () async {
                            setModalState(() => scanning = true);
                            try {
                              final result = await _pickAndScanOmpreng(ctx);
                              if (!ctx.mounted) return;
                              setModalState(() {
                                if (result != null) {
                                  scanResult = result;
                                  countCtrl.text = result.count.toString();
                                }
                              });
                            } catch (e) {
                              _showSnack('Gagal memindai foto: $e', error: true);
                            } finally {
                              if (ctx.mounted) {
                                setModalState(() => scanning = false);
                              }
                            }
                          },
                    icon: scanning
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.document_scanner_rounded),
                    label: Text(
                      scanning
                          ? 'Memindai foto ompreng...'
                          : 'Scan Foto & Hitung Otomatis (AI)',
                    ),
                  ),
                ),
                if (scanResult != null) ...[
                  const SizedBox(height: 10),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AppColors.primary.withValues(alpha: 0.25),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hasil AI: ${scanResult!.count} ompreng terdeteksi '
                          '(akurasi ${(scanResult!.avgConfidence * 100).round()}%). '
                          'Anda tetap bisa mengubah angka di bawah.',
                          style: AppTextStyles.caption.copyWith(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (scanResult!.annotatedImageBase64 != null) ...[
                          const SizedBox(height: 8),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Image.memory(
                              base64Decode(scanResult!.annotatedImageBase64!),
                              height: 150,
                              width: double.infinity,
                              fit: BoxFit.contain,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                TextField(
                  controller: countCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Jumlah Ompreng Diterima *',
                    hintText: 'Contoh: 120',
                    prefixIcon: Icon(Icons.inventory_2_outlined),
                  ),
                ),
                const SizedBox(height: 14),
                const Text('Kondisi Makanan & Kemasan', style: AppTextStyles.labelLarge),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: ChoiceChip(
                        label: const Text('Baik / Layak'),
                        selected: condition == 'BAIK',
                        onSelected: (_) =>
                            setModalState(() => condition = 'BAIK'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ChoiceChip(
                        label: const Text('Bermasalah'),
                        selected: condition == 'BERMASALAH',
                        selectedColor: Colors.orange.shade100,
                        onSelected: (_) =>
                            setModalState(() => condition = 'BERMASALAH'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: notesCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Catatan (opsional)',
                    hintText: 'Misal: datang pukul 09.15, kemasan rapi',
                  ),
                ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: saving
                        ? null
                        : () async {
                            final count = int.tryParse(countCtrl.text.trim());
                            if (count == null || count < 0) {
                              _showSnack(
                                'Masukkan jumlah ompreng yang valid (>= 0).',
                                error: true,
                              );
                              return;
                            }
                            setModalState(() => saving = true);
                            final res = await _service.receiveOmpreng(
                              receivedCount: count,
                              foodCondition: condition,
                              notes: notesCtrl.text,
                            );
                            if (!ctx.mounted) return;
                            setModalState(() => saving = false);
                            if (res.success) {
                              Navigator.pop(ctx, true);
                            } else {
                              _showSnack(
                                res.message,
                                error: true,
                              );
                            }
                          },
                    child: Text(saving ? 'Menyimpan...' : 'Simpan Penerimaan'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (saved == true) {
      _showSnack('Jumlah ompreng datang berhasil disimpan.');
      _loadAll();
    }
  }

  Future<void> _openReturnSheet() async {
    if (_todayLog == null) {
      _showSnack(
        'Catat jumlah ompreng datang terlebih dahulu hari ini.',
        error: true,
      );
      return;
    }

    final received = _todayLog!.receivedCount;
    final retCtrl = TextEditingController(
      text: _todayLog!.returnedCount?.toString() ?? received.toString(),
    );
    final dmgCtrl = TextEditingController(
      text: _todayLog!.damagedCount.toString(),
    );
    final notesCtrl = TextEditingController(
      text: _todayLog!.returnedNotes ?? '',
    );
    bool saving = false;
    bool scanning = false;
    OmprengScanResult? scanResult;

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final retVal = int.tryParse(retCtrl.text.trim()) ?? 0;
          final dmgVal = int.tryParse(dmgCtrl.text.trim()) ?? 0;
          final missing = (received - retVal - dmgVal).clamp(0, received);

          return Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              20,
              20,
              MediaQuery.of(ctx).viewInsets.bottom + 24,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Catat Pengembalian Ompreng',
                    style: AppTextStyles.titleMedium.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Total ompreng diterima hari ini: $received buah',
                    style: AppTextStyles.bodySmall.copyWith(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const _ScanPhotoHint(),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: (scanning || saving)
                          ? null
                          : () async {
                              setModalState(() => scanning = true);
                              try {
                                final result = await _pickAndScanOmpreng(ctx);
                                if (!ctx.mounted) return;
                                setModalState(() {
                                  if (result != null) {
                                    scanResult = result;
                                    retCtrl.text = result.count.toString();
                                  }
                                });
                              } catch (e) {
                                _showSnack('Gagal memindai foto: $e', error: true);
                              } finally {
                                if (ctx.mounted) {
                                  setModalState(() => scanning = false);
                                }
                              }
                            },
                      icon: scanning
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.document_scanner_rounded),
                      label: Text(
                        scanning
                            ? 'Memindai foto ompreng...'
                            : 'Scan Foto Pengembalian (AI)',
                      ),
                    ),
                  ),
                  if (scanResult != null) ...[
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: AppColors.primary.withValues(alpha: 0.25),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Hasil AI: ${scanResult!.count} ompreng terdeteksi '
                            '(akurasi ${(scanResult!.avgConfidence * 100).round()}%).',
                            style: AppTextStyles.caption.copyWith(
                              color: AppColors.primary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          if (scanResult!.annotatedImageBase64 != null) ...[
                            const SizedBox(height: 8),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: Image.memory(
                                base64Decode(scanResult!.annotatedImageBase64!),
                                height: 150,
                                width: double.infinity,
                                fit: BoxFit.contain,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 14),
                  TextField(
                    controller: retCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setModalState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Jumlah Dikembalikan (Utuh) *',
                      prefixIcon: Icon(Icons.assignment_return_outlined),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: dmgCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setModalState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Jumlah Rusak',
                      prefixIcon: Icon(Icons.broken_image_outlined),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: missing > 0
                          ? Colors.red.shade50
                          : Colors.green.shade50,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      missing > 0
                          ? 'Selisih / Belum Kembali: $missing buah'
                          : 'Semua ompreng tercatat lengkap kembali',
                      style: AppTextStyles.bodySmall.copyWith(
                        color: missing > 0
                            ? Colors.red.shade700
                            : Colors.green.shade700,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: notesCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Catatan Pengembalian (opsional)',
                      hintText: 'Misal: 2 tutup retak, sisanya lengkap',
                    ),
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: saving
                          ? null
                          : () async {
                              final ret = int.tryParse(retCtrl.text.trim());
                              final dmg =
                                  int.tryParse(dmgCtrl.text.trim()) ?? 0;
                              if (ret == null || ret < 0 || dmg < 0) {
                                _showSnack(
                                  'Masukkan angka yang valid (>= 0).',
                                  error: true,
                                );
                                return;
                              }
                              setModalState(() => saving = true);
                              final res = await _service.returnOmpreng(
                                returnedCount: ret,
                                damagedCount: dmg,
                                notes: notesCtrl.text,
                              );
                              if (!ctx.mounted) return;
                              setModalState(() => saving = false);
                              if (res.success) {
                                Navigator.pop(ctx, true);
                              } else {
                                _showSnack(
                                  res.message,
                                  error: true,
                                );
                              }
                            },
                      child: Text(
                        saving ? 'Menyimpan...' : 'Simpan Pengembalian',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );

    if (saved == true) {
      _showSnack('Pengembalian ompreng berhasil dicatat.');
      _loadAll();
    }
  }

  Future<void> _openIncidentSheet() async {
    final descCtrl = TextEditingController();
    final affectedCtrl = TextEditingController(text: '0');
    String severity = 'LOW';
    bool saving = false;

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Lapor Insiden Pangan ke SPPG',
                  style: AppTextStyles.titleMedium.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 12),
                const Text('Tingkat Keparahan', style: AppTextStyles.labelLarge),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: const Text('Ringan (LOW)'),
                      selected: severity == 'LOW',
                      onSelected: (_) =>
                          setModalState(() => severity = 'LOW'),
                    ),
                    ChoiceChip(
                      label: const Text('Sedang (MEDIUM)'),
                      selected: severity == 'MEDIUM',
                      onSelected: (_) =>
                          setModalState(() => severity = 'MEDIUM'),
                    ),
                    ChoiceChip(
                      label: const Text('Tinggi (HIGH)'),
                      selected: severity == 'HIGH',
                      onSelected: (_) =>
                          setModalState(() => severity = 'HIGH'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: affectedCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Jumlah Porsi / Siswa Terdampak',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: descCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Keterangan Masalah *',
                    hintText: 'Jelaskan temuan di sekolah (basi, bau, tumpah, dll.)',
                  ),
                ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: saving
                        ? null
                        : () async {
                            if (descCtrl.text.trim().length < 5) {
                              _showSnack(
                                'Keterangan masalah minimal 5 karakter.',
                                error: true,
                              );
                              return;
                            }
                            setModalState(() => saving = true);
                            final res = await _service.reportIncident(
                              severity: severity,
                              affectedCount:
                                  int.tryParse(affectedCtrl.text.trim()) ?? 0,
                              description: descCtrl.text,
                            );
                            if (!ctx.mounted) return;
                            setModalState(() => saving = false);
                            if (res.success) {
                              Navigator.pop(ctx, true);
                            } else {
                              _showSnack(
                                res.message,
                                error: true,
                              );
                            }
                          },
                    child: Text(saving ? 'Mengirim...' : 'Kirim Laporan'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (saved == true) {
      _showSnack('Laporan insiden berhasil dikirim ke SPPG.');
      _loadAll();
    }
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      _buildDashboardTab(),
      _buildReportsTab(),
      _buildAllergyAndIncidentTab(),
      _buildProfileTab(),
    ];

    return Scaffold(
      backgroundColor: AppColors.background,
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: _loadAll,
                          child: const Text('Coba Lagi'),
                        ),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _loadAll,
                  child: pages[_tabIndex],
                ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _tabIndex,
        onTap: (i) => setState(() => _tabIndex = i),
        type: BottomNavigationBarType.fixed,
        selectedItemColor: AppColors.primary,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.dashboard_rounded),
            label: 'Beranda',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.inventory_rounded),
            label: 'Laporan',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.health_and_safety_rounded),
            label: 'Alergi & Insiden',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.person_rounded),
            label: 'Profil',
          ),
        ],
      ),
    );
  }

  Widget _buildDashboardTab() {
    final auth = context.watch<AuthProvider>();
    final school = _dashboard?['school'] as Map<String, dynamic>?;
    final sppg = school?['sppg'] as Map<String, dynamic>?;
    final todayMenu = _dashboard?['today_menu'] as Map<String, dynamic>?;
    final menuItems = todayMenu?['items'] as List<dynamic>? ?? const [];
    final studentCount = (_dashboard?['student_count'] as num?)?.toInt() ?? 0;
    final allergyCount =
        (_dashboard?['allergy_student_count'] as num?)?.toInt() ?? 0;

    return ListView(
      padding: EdgeInsets.zero,
      children: [
        Container(
          padding: EdgeInsets.fromLTRB(
            20,
            MediaQuery.of(context).padding.top + 18,
            20,
            24,
          ),
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: AppColors.heroGradient,
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.vertical(bottom: Radius.circular(26)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.verified_user_rounded,
                      color: Colors.white, size: 22),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'PIC Sekolah • ${auth.userName}',
                      style: AppTextStyles.titleMedium.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '${school?['name'] ?? auth.user?.schoolName ?? '-'} (${school?['level'] ?? '-'})',
                style: AppTextStyles.bodyMedium.copyWith(
                  color: Colors.white.withValues(alpha: 0.95),
                  fontWeight: FontWeight.w600,
                ),
              ),
              if (sppg != null)
                Text(
                  'SPPG: ${sppg['nama']}',
                  style: AppTextStyles.bodySmall.copyWith(
                    color: Colors.white.withValues(alpha: 0.82),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Aksi cepat ompreng hari ini
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: _openReceiveSheet,
                      icon: const Icon(Icons.move_to_inbox_rounded),
                      label: const Text('Ompreng Datang'),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _openReturnSheet,
                      icon: const Icon(Icons.outbox_rounded),
                      label: const Text('Ompreng Kembali'),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Status Ompreng Hari Ini
              _SectionCard(
                title: 'Status Ompreng Hari Ini',
                child: _todayLog == null
                    ? Text(
                        'Belum ada pencatatan ompreng hari ini. Ketuk "Ompreng Datang" saat pengiriman tiba.',
                        style: AppTextStyles.bodySmall.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              _MetricChip(
                                label: 'Diterima',
                                value: '${_todayLog!.receivedCount}',
                                color: Colors.blue,
                              ),
                              _MetricChip(
                                label: 'Kembali',
                                value: '${_todayLog!.returnedCount ?? '-'}',
                                color: Colors.green,
                              ),
                              _MetricChip(
                                label: 'Rusak',
                                value: '${_todayLog!.damagedCount}',
                                color: Colors.orange,
                              ),
                              _MetricChip(
                                label: 'Hilang',
                                value: '${_todayLog!.missingCount}',
                                color: Colors.red,
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Text(
                            'Kondisi makanan: ${_todayLog!.foodCondition} • Status: ${_statusText(_todayLog!.status)}',
                            style: AppTextStyles.bodySmall.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
              ),
              const SizedBox(height: 14),

              // Info Siswa & Alergi
              Row(
                children: [
                  Expanded(
                    child: _SectionCard(
                      title: 'Siswa Terdaftar',
                      child: Text(
                        '$studentCount siswa',
                        style: AppTextStyles.titleMedium.copyWith(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _SectionCard(
                      title: 'Siswa Punya Alergi',
                      child: Text(
                        '$allergyCount siswa',
                        style: AppTextStyles.titleMedium.copyWith(
                          color: Colors.orange.shade800,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),

              // Menu MBG Hari Ini
              _SectionCard(
                title: 'Menu MBG Sekolah Hari Ini',
                child: menuItems.isEmpty
                    ? Text(
                        'Belum ada jadwal menu MBG untuk hari ini.',
                        style: AppTextStyles.bodySmall.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: menuItems.map((it) {
                          final m = it as Map<String, dynamic>;
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Row(
                              children: [
                                const Icon(Icons.restaurant_menu_rounded,
                                    size: 16, color: AppColors.primary),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    '${m['name']} (${m['portion_gram']} g)',
                                    style: AppTextStyles.bodySmall.copyWith(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          );
                        }).toList(),
                      ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildReportsTab() {
    return ListView(
      padding: EdgeInsets.fromLTRB(
        16,
        MediaQuery.of(context).padding.top + 16,
        16,
        24,
      ),
      children: [
        Text(
          'Laporan Ompreng Sekolah',
          style: AppTextStyles.titleLarge.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        Text(
          'Rekap 30 hari terakhir & riwayat pencatatan harian',
          style: AppTextStyles.bodySmall.copyWith(color: AppColors.textSecondary),
        ),
        const SizedBox(height: 14),
        _SectionCard(
          title: 'Ringkasan 30 Hari',
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _MetricChip(
                label: 'Diterima',
                value: '${_summary30d.totalReceived}',
                color: Colors.blue,
              ),
              _MetricChip(
                label: 'Kembali',
                value: '${_summary30d.totalReturned}',
                color: Colors.green,
              ),
              _MetricChip(
                label: 'Rusak',
                value: '${_summary30d.totalDamaged}',
                color: Colors.orange,
              ),
              _MetricChip(
                label: 'Hilang',
                value: '${_summary30d.totalMissing}',
                color: Colors.red,
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        if (_logs.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 32),
            child: Center(child: Text('Belum ada riwayat catatan ompreng.')),
          )
        else
          ..._logs.map(
            (log) => Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: Colors.grey.shade200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        log.date,
                        style: AppTextStyles.titleSmall.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: _statusColor(log.status).withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          _statusText(log.status),
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: _statusColor(log.status),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Diterima: ${log.receivedCount} • Dikembalikan: ${log.returnedCount ?? '-'} • Rusak: ${log.damagedCount} • Hilang: ${log.missingCount}',
                    style: AppTextStyles.bodySmall,
                  ),
                  if ((log.receivedNotes ?? '').isNotEmpty ||
                      (log.returnedNotes ?? '').isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      [log.receivedNotes, log.returnedNotes]
                          .where((e) => e != null && e.isNotEmpty)
                          .join(' | '),
                      style: AppTextStyles.caption.copyWith(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildAllergyAndIncidentTab() {
    return ListView(
      padding: EdgeInsets.fromLTRB(
        16,
        MediaQuery.of(context).padding.top + 16,
        16,
        24,
      ),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Text(
                'Alergi Siswa & Insiden',
                style: AppTextStyles.titleLarge
                    .copyWith(fontWeight: FontWeight.w700),
              ),
            ),
            ElevatedButton.icon(
              onPressed: _openIncidentSheet,
              icon: const Icon(Icons.report_problem_outlined, size: 18),
              label: const Text('Lapor Insiden'),
            ),
          ],
        ),
        const SizedBox(height: 14),
        _SectionCard(
          title: 'Daftar Siswa Beralergi (${_allergyStudents.length})',
          child: _allergyStudents.isEmpty
              ? const Text('Tidak ada siswa dengan catatan alergi.')
              : Column(
                  children: _allergyStudents.map((s) {
                    final list = (s['allergies'] as List<dynamic>? ?? const [])
                        .map((e) => e.toString())
                        .toList();
                    final other = s['allergy_other'] as String?;
                    if (other != null && other.isNotEmpty) list.add(other);
                    return ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.warning_amber_rounded,
                          color: Colors.orange),
                      title: Text(
                        '${s['name']}${s['class'] != null ? ' (${s['class']})' : ''}',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      subtitle: Text('Alergi: ${list.join(', ')}'),
                    );
                  }).toList(),
                ),
        ),
        const SizedBox(height: 14),
        _SectionCard(
          title: 'Riwayat Laporan Insiden ke SPPG (${_incidents.length})',
          child: _incidents.isEmpty
              ? const Text('Belum ada laporan insiden pangan.')
              : Column(
                  children: _incidents.map((inc) {
                    return ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        '${inc['incident_date']} • ${inc['severity']}',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      subtitle: Text('${inc['description']}'),
                      trailing: Text(
                        '${inc['status']}',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    );
                  }).toList(),
                ),
        ),
      ],
    );
  }

  Widget _buildProfileTab() {
    final auth = context.watch<AuthProvider>();
    final user = auth.user;

    return ListView(
      padding: EdgeInsets.fromLTRB(
        16,
        MediaQuery.of(context).padding.top + 20,
        16,
        24,
      ),
      children: [
        _SectionCard(
          title: 'Profil PIC Sekolah',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                user?.name ?? '-',
                style: AppTextStyles.titleMedium
                    .copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Text(user?.email ?? '-', style: AppTextStyles.bodySmall),
              const Divider(height: 24),
              Text('Sekolah: ${user?.schoolName ?? '-'}'),
              const SizedBox(height: 4),
              Text('SPPG: ${user?.sppgName ?? '-'}'),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () async {
              await context.read<AuthProvider>().logout();
              if (!mounted) return;
              context.go('/login');
            },
            icon: const Icon(Icons.logout_rounded, color: AppColors.error),
            label: const Text(
              'Keluar dari Akun PIC',
              style: TextStyle(color: AppColors.error),
            ),
          ),
        ),
      ],
    );
  }

  String _statusText(String status) {
    switch (status) {
      case 'RETURNED':
        return 'Lengkap Kembali';
      case 'DISCREPANCY':
        return 'Ada Selisih/Rusak';
      default:
        return 'Baru Diterima';
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'RETURNED':
        return Colors.green.shade700;
      case 'DISCREPANCY':
        return Colors.red.shade700;
      default:
        return Colors.blue.shade700;
    }
  }
}

class _SectionCard extends StatelessWidget {
  final String title;
  final Widget child;

  const _SectionCard({required this.title, required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTextStyles.titleSmall.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }
}

class _MetricChip extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _MetricChip({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w800,
            color: color,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: TextStyle(fontSize: 11, color: Colors.grey.shade700),
        ),
      ],
    );
  }
}

class _ScanPhotoHint extends StatelessWidget {
  const _ScanPhotoHint();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.amber.shade50,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.amber.shade200),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.camera_enhance_rounded,
            size: 18,
            color: Colors.amber.shade900,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Foto ompreng harus diambil dari arah samping, cukup cahaya, dan tiap susunan ompreng terlihat jelas agar AI menghitung akurat.',
              style: AppTextStyles.caption.copyWith(
                color: Colors.amber.shade900,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
