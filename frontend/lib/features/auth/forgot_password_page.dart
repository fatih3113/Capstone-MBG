// Halaman Lupa Password: kirim kode reset 6 digit ke email, lalu verifikasi kode & atur password baru.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/utils/validators.dart';
import '../../data/services/auth_service.dart';
import '../../shared/widgets/custom_button.dart';
import '../../shared/widgets/custom_text_field.dart';
import 'widgets/auth_success_dialog.dart';

class ForgotPasswordPage extends StatefulWidget {
  const ForgotPasswordPage({super.key});

  @override
  State<ForgotPasswordPage> createState() => _ForgotPasswordPageState();
}

class _ForgotPasswordPageState extends State<ForgotPasswordPage> {
  final _emailFormKey = GlobalKey<FormState>();
  final _resetFormKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _codeController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _authService = AuthService();

  bool _isLoading = false;
  bool _codeSent = false;

  @override
  void dispose() {
    _emailController.dispose();
    _codeController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  void _showNotif(String message, {required bool success}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(
                success ? Icons.check_circle_rounded : Icons.error_rounded,
                color: Colors.white,
              ),
              const SizedBox(width: 10),
              Expanded(child: Text(message)),
            ],
          ),
          backgroundColor: success ? AppColors.success : AppColors.error,
          behavior: SnackBarBehavior.floating,
          margin: const EdgeInsets.all(16),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      );
  }

  Future<void> _handleSendCode() async {
    if (!_emailFormKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    final res = await _authService.forgotPassword(
      email: _emailController.text.trim(),
    );

    if (!mounted) return;
    setState(() => _isLoading = false);

    if (res.success) {
      setState(() => _codeSent = true);
      _showNotif(
        res.message.isNotEmpty
            ? res.message
            : 'Kode reset password telah dikirim ke email Anda.',
        success: true,
      );
    } else {
      _showNotif(res.message, success: false);
    }
  }

  Future<void> _handleResendCode() async {
    setState(() => _isLoading = true);
    final res = await _authService.forgotPassword(
      email: _emailController.text.trim(),
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    _showNotif(
      res.success
          ? 'Kode reset baru telah dikirim ke email Anda.'
          : res.message,
      success: res.success,
    );
  }

  Future<void> _handleResetPassword() async {
    if (!_resetFormKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    final res = await _authService.resetPassword(
      email: _emailController.text.trim(),
      code: _codeController.text.trim(),
      newPassword: _newPasswordController.text,
    );

    if (!mounted) return;
    setState(() => _isLoading = false);

    if (res.success) {
      await showAuthSuccessDialog(
        context,
        title: 'Password Berhasil Diubah!',
        subtitle: 'Silakan login kembali menggunakan password baru Anda.',
      );
      if (!mounted) return;
      context.go('/login');
    } else {
      _showNotif(res.message, success: false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_codeSent ? 'Atur Password Baru' : 'Lupa Password'),
        leading: IconButton(
          onPressed: () {
            if (_codeSent) {
              setState(() => _codeSent = false);
            } else {
              context.pop();
            }
          },
          icon: const Icon(Icons.arrow_back_ios_new_rounded),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: _codeSent ? _buildResetForm() : _buildEmailForm(),
        ),
      ),
    );
  }

  Widget _buildEmailForm() {
    return Form(
      key: _emailFormKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.primaryLighter,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.lock_reset_rounded,
                      color: Colors.white, size: 24),
                ),
                const SizedBox(width: 16),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Reset Password', style: AppTextStyles.titleMedium),
                      SizedBox(height: 4),
                      Text(
                        'Masukkan email terdaftar dan kami akan mengirim kode verifikasi 6 digit.',
                        style: AppTextStyles.bodySmall,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          CustomTextField(
            label: 'Email',
            hint: 'email@contoh.com',
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
            prefixIcon: const Icon(Icons.email_outlined,
                color: AppColors.textHint, size: 20),
            validator: Validators.email,
          ),
          const SizedBox(height: 24),
          CustomButton(
            label: 'Kirim Kode Reset',
            onPressed: _isLoading ? null : _handleSendCode,
            isLoading: _isLoading,
            icon: const Icon(Icons.send_rounded, color: Colors.white, size: 18),
          ),
        ],
      ),
    );
  }

  Widget _buildResetForm() {
    return Form(
      key: _resetFormKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.primaryLighter,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                const Icon(Icons.mark_email_read_outlined,
                    color: AppColors.primary, size: 28),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Masukkan kode 6 digit yang dikirim ke ${_emailController.text.trim()} (berlaku 15 menit).',
                    style: AppTextStyles.bodySmall,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          TextFormField(
            controller: _codeController,
            keyboardType: TextInputType.number,
            maxLength: 6,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            decoration: const InputDecoration(
              labelText: 'Kode Verifikasi (6 Digit)',
              hintText: 'Contoh: 123456',
              counterText: '',
              prefixIcon: Icon(Icons.pin_outlined,
                  color: AppColors.textHint, size: 20),
            ),
            validator: (v) {
              final value = v?.trim() ?? '';
              if (value.length != 6) {
                return 'Masukkan 6 digit kode verifikasi';
              }
              return null;
            },
          ),
          const SizedBox(height: 16),
          CustomTextField(
            label: 'Password Baru',
            hint: 'Minimal 8 karakter',
            controller: _newPasswordController,
            isPassword: true,
            prefixIcon: const Icon(Icons.lock_outline,
                color: AppColors.textHint, size: 20),
            validator: Validators.password,
          ),
          const SizedBox(height: 16),
          CustomTextField(
            label: 'Konfirmasi Password Baru',
            hint: 'Ulangi password baru',
            controller: _confirmPasswordController,
            isPassword: true,
            prefixIcon: const Icon(Icons.lock_outline,
                color: AppColors.textHint, size: 20),
            validator: (v) =>
                Validators.confirmPassword(v, _newPasswordController.text),
          ),
          const SizedBox(height: 24),
          CustomButton(
            label: 'Ubah Password',
            onPressed: _isLoading ? null : _handleResetPassword,
            isLoading: _isLoading,
            icon: const Icon(Icons.check_rounded, color: Colors.white, size: 18),
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              TextButton(
                onPressed: _isLoading
                    ? null
                    : () => setState(() => _codeSent = false),
                child: const Text('Ganti Email'),
              ),
              TextButton(
                onPressed: _isLoading ? null : _handleResendCode,
                child: const Text('Kirim Ulang Kode'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
