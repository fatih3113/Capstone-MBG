import 'dart:math' as math;
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import '../../core/theme/app_colors.dart';

/// Maskot Robot interaktif untuk tombol Asisten Gizi di Home dan avatar di Chatbot.
/// Tangan kanan melambai secara berkala dan pupil mata mengikuti posisi cursor/sentuhan.
class RobotMascotAvatar extends StatefulWidget {
  final double size;
  final bool withBackground;

  const RobotMascotAvatar({
    super.key,
    this.size = 44,
    this.withBackground = true,
  });

  @override
  State<RobotMascotAvatar> createState() => _RobotMascotAvatarState();
}

class _RobotMascotAvatarState extends State<RobotMascotAvatar>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  /// Target arah pandang mata ternormalisasi dalam rentang [-1, 1].
  Offset _targetLook = Offset.zero;

  /// Posisi pandang mata saat ini (diinterpolasi agar gerakannya mulus).
  Offset _currentLook = Offset.zero;

  /// Waktu terakhir pointer aktif; setelah beberapa detik mata kembali ke tengah.
  DateTime _lastPointerTime = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3600),
    )..addListener(_onTick);
    _controller.repeat();
    GestureBinding.instance.pointerRouter.addGlobalRoute(_handlePointerEvent);
  }

  @override
  void dispose() {
    GestureBinding.instance.pointerRouter.removeGlobalRoute(_handlePointerEvent);
    _controller.removeListener(_onTick);
    _controller.dispose();
    super.dispose();
  }

  void _handlePointerEvent(PointerEvent event) {
    if (!mounted) return;
    if (event is PointerHoverEvent ||
        event is PointerMoveEvent ||
        event is PointerDownEvent) {
      final renderObject = context.findRenderObject();
      if (renderObject is! RenderBox || !renderObject.hasSize) return;

      final local = renderObject.globalToLocal(event.position);
      final center = renderObject.size.center(Offset.zero);
      final delta = local - center;

      // Normalisasi terhadap jarak nyaman (120 px) agar gerakan mata responsif.
      const maxRange = 120.0;
      final dx = (delta.dx / maxRange).clamp(-1.0, 1.0);
      final dy = (delta.dy / maxRange).clamp(-1.0, 1.0);

      _targetLook = Offset(dx, dy);
      _lastPointerTime = DateTime.now();
    }
  }

  void _onTick() {
    final idleDuration = DateTime.now().difference(_lastPointerTime);
    final goal =
        idleDuration.inSeconds >= 4 ? Offset.zero : _targetLook;

    _currentLook = Offset.lerp(_currentLook, goal, 0.16) ?? goal;
  }

  @override
  Widget build(BuildContext context) {
    final robotSize = widget.withBackground ? widget.size * 0.88 : widget.size;

    final robot = AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = _controller.value; // 0.0 -> 1.0 setiap 3.6 detik
        final bobY = math.sin(t * 2 * math.pi) * (robotSize * 0.025);

        return Transform.translate(
          offset: Offset(0, bobY),
          child: CustomPaint(
            size: Size.square(robotSize),
            painter: _InteractiveRobotPainter(
              progress: t,
              lookOffset: _currentLook,
            ),
          ),
        );
      },
    );

    if (!widget.withBackground) return robot;

    return Container(
      width: widget.size,
      height: widget.size,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: AppColors.primaryGradient,
        ),
      ),
      child: Center(child: robot),
    );
  }
}

class _InteractiveRobotPainter extends CustomPainter {
  final double progress;
  final Offset lookOffset;

  const _InteractiveRobotPainter({
    required this.progress,
    required this.lookOffset,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    const twoPi = 2 * math.pi;

    // Sudut lambaian tangan kanan ke arah luar kanan (positif = searah jarum jam)
    final wavePhase = math.sin(progress * twoPi * 2);
    final rightArmAngle = 0.68 + wavePhase * 0.34;

    // Sedikit ayunan lembut tangan kiri
    final leftArmAngle = 0.12 + math.sin(progress * twoPi) * 0.06;

    // Kedipan mata singkat di akhir siklus
    final blinkProgress = progress > 0.90 ? (progress - 0.90) / 0.10 : 0.0;
    final eyeOpenFactor = blinkProgress > 0
        ? (1.0 - math.sin(blinkProgress * math.pi) * 0.88).clamp(0.12, 1.0)
        : 1.0;

    // Warna tema MBG
    final bodyGreen = Paint()..color = const Color(0xFF22C55E);
    final bodyDarkGreen = Paint()..color = const Color(0xFF15803D);
    final headMint = Paint()..color = const Color(0xFFDCFCE7);
    final headBorder = Paint()
      ..color = const Color(0xFF16A34A)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.032;
    final darkVisor = Paint()..color = const Color(0xFF0F3D22);
    final yellowAccent = Paint()..color = const Color(0xFFFACC15);
    final cheekPink = Paint()..color = const Color(0xFFFDA4AF).withValues(alpha: 0.75);
    final whitePaint = Paint()..color = Colors.white;
    final eyeGlow = Paint()..color = const Color(0xFF6EE7B7);

    // Bayangan lembut di bawah robot
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.5, h * 0.94),
        width: w * 0.44,
        height: h * 0.06,
      ),
      Paint()..color = Colors.black.withValues(alpha: 0.14),
    );

    // --- TANGAN KIRI (sisi kiri viewer) ---
    canvas.save();
    canvas.translate(w * 0.27, h * 0.65);
    canvas.rotate(leftArmAngle);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(-w * 0.09, -w * 0.03, w * 0.10, w * 0.22),
        Radius.circular(w * 0.05),
      ),
      bodyDarkGreen,
    );
    canvas.drawCircle(Offset(-w * 0.04, w * 0.19), w * 0.052, yellowAccent);
    canvas.restore();

    // --- BADAN ---
    final bodyRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.29, h * 0.59, w * 0.42, w * 0.29),
      Radius.circular(w * 0.13),
    );
    canvas.drawRRect(bodyRect, bodyGreen);
    canvas.drawRRect(bodyRect, headBorder);

    // Panel dada & emblem kuning gizi
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.37, h * 0.66, w * 0.26, w * 0.15),
        Radius.circular(w * 0.06),
      ),
      headMint,
    );
    canvas.drawCircle(Offset(w * 0.50, h * 0.735), w * 0.042, yellowAccent);

    // --- TANGAN KANAN ROBOT (terangkat keluar & melambai di sisi kanan) ---
    canvas.save();
    canvas.translate(w * 0.71, h * 0.66);
    canvas.rotate(rightArmAngle);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(-w * 0.04, -w * 0.23, w * 0.095, w * 0.23),
        Radius.circular(w * 0.048),
      ),
      bodyGreen,
    );
    // Telapak tangan kuning cerah
    canvas.drawCircle(Offset(w * 0.008, -w * 0.24), w * 0.060, yellowAccent);
    // Garis kecil efek lambaian
    final waveArcPaint = Paint()
      ..color = const Color(0xFF16A34A).withValues(alpha: 0.65)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.022
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromCircle(center: Offset(w * 0.008, -w * 0.24), radius: w * 0.105),
      -math.pi * 0.35,
      math.pi * 0.55,
      false,
      waveArcPaint,
    );
    canvas.restore();

    // --- ANTENA ATAS (sedikit bergoyang) ---
    final antennaSwing = math.sin(progress * twoPi) * (w * 0.02);
    final antennaPaint = Paint()
      ..color = const Color(0xFF15803D)
      ..strokeWidth = w * 0.045
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawLine(
      Offset(w * 0.50, h * 0.20),
      Offset(w * 0.50 + antennaSwing, h * 0.09),
      antennaPaint,
    );
    canvas.drawCircle(
      Offset(w * 0.50 + antennaSwing, h * 0.08),
      w * 0.055,
      yellowAccent,
    );

    // --- TELINGA KIRI & KANAN ---
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.13, h * 0.33, w * 0.08, h * 0.17),
        Radius.circular(w * 0.04),
      ),
      yellowAccent,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.79, h * 0.33, w * 0.08, h * 0.17),
        Radius.circular(w * 0.04),
      ),
      yellowAccent,
    );

    // --- KEPALA ---
    final headRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.19, h * 0.19, w * 0.62, h * 0.43),
      Radius.circular(w * 0.17),
    );
    canvas.drawRRect(headRect, headMint);
    canvas.drawRRect(headRect, headBorder);

    // --- VISOR WAJAH ---
    final visorRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.25, h * 0.25, w * 0.50, h * 0.28),
      Radius.circular(w * 0.11),
    );
    canvas.drawRRect(visorRect, darkVisor);

    // Pipi merona
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.30, h * 0.47),
        width: w * 0.08,
        height: h * 0.04,
      ),
      cheekPink,
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.70, h * 0.47),
        width: w * 0.08,
        height: h * 0.04,
      ),
      cheekPink,
    );

    // --- MATA MENGIKUTI CURSOR / SENTUHAN ---
    final eyeMaxShiftX = w * 0.036;
    final eyeMaxShiftY = h * 0.028;
    final pupilShift = Offset(
      lookOffset.dx * eyeMaxShiftX,
      lookOffset.dy * eyeMaxShiftY,
    );

    for (final eyeCenterX in [w * 0.385, w * 0.615]) {
      final baseCenter = Offset(eyeCenterX, h * 0.375);

      // Bingkai mata bercahaya
      canvas.drawOval(
        Rect.fromCenter(
          center: baseCenter,
          width: w * 0.115,
          height: h * 0.115 * eyeOpenFactor,
        ),
        eyeGlow,
      );

      if (eyeOpenFactor > 0.25) {
        // Pupil gelap yang bergerak mengikuti cursor
        final pupilCenter = baseCenter + pupilShift;
        canvas.drawOval(
          Rect.fromCenter(
            center: pupilCenter,
            width: w * 0.064,
            height: h * 0.068 * eyeOpenFactor,
          ),
          darkVisor,
        );
        // Kilau mata putih
        canvas.drawCircle(
          pupilCenter + Offset(-w * 0.014, -h * 0.014),
          w * 0.016,
          whitePaint,
        );
      }
    }

    // --- SENYUM RAMAH ---
    final smilePaint = Paint()
      ..color = const Color(0xFF6EE7B7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.024
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromCenter(
        center: Offset(w * 0.50, h * 0.445),
        width: w * 0.13,
        height: h * 0.075,
      ),
      0.2,
      math.pi - 0.4,
      false,
      smilePaint,
    );
  }

  @override
  bool shouldRepaint(covariant _InteractiveRobotPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.lookOffset != lookOffset;
  }
}
