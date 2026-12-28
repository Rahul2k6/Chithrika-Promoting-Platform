// Chithrika Publish — Drop-in Flutter Android Service
// Replaces the legacy flipbook export option with:
//   "Publish Flip Style on Chithrika"
//
// Add to pubspec.yaml:
//   cryptography: ^2.7.0
//   http: ^1.2.2
//   share_plus: ^10.0.0
//
// Note: This workspace hosts only the Chithrika web platform; drop this file
// into your Flutter mobile repository and wire it to your existing flipbook
// editor data model without modifying the local flipbook preview engine.

import 'dart:convert';
import 'dart:typed_data';
import 'package:cryptography/cryptography.dart';
import 'package:http/http.dart' as http;

class ChithrikaPublishResult {
  final String bookId;
  final String shareUrl; // Includes #k= decryption key fragment (never sent to server)
  final String managementToken; // Shown ONCE inside mobile app; save securely
  final String recoveryCode; // Shown ONCE inside mobile app; save securely
  final String ciphertextSha256;
  final int encryptedSizeBytes;

  ChithrikaPublishResult({
    required this.bookId,
    required this.shareUrl,
    required this.managementToken,
    required this.recoveryCode,
    required this.ciphertextSha256,
    required this.encryptedSizeBytes,
  });
}

class ChithrikaPublishService {
  final String apiBaseUrl; // e.g. 'https://chithrika-api.vidhviit-api-2027.workers.dev'
  final String webBaseUrl; // e.g. 'https://chithrika.netlify.app'

  ChithrikaPublishService({
    required this.apiBaseUrl,
    this.webBaseUrl = 'https://chithrika.netlify.app',
  });

  /// Encrypts the flipbook payload strictly on-device using AES-256-GCM,
  /// computes SHA-256 integrity hash, and uploads the encrypted .cpbk envelope.
  Future<ChithrikaPublishResult> publishFlipbook({
    required Map<String, dynamic> bookPayloadV1,
    required String description,
    required String category,
    required String language,
    required List<String> tags,
    required bool isUnlisted,
    required String coverDataUrl, // data:image/webp;base64,... (compressed on device)
    required String authorDisplayName,
    String? authorBio,
    String? authorEmail,
    String? authorPhone,
    String? authorWhatsapp,
    String preferredContactMethod = 'none',
    bool makeContactPublic = false,
    Map<String, String>? socialLinks,
  }) async {
    final algorithm = AesGcm.with256bits();
    final secretKey = await algorithm.newSecretKey();
    final secretKeyBytes = await secretKey.extractBytes();
    final nonce = algorithm.newNonce(); // 12-byte GCM IV

    final plaintextBytes = utf8.encode(jsonEncode(bookPayloadV1));
    final secretBox = await algorithm.encrypt(
      plaintextBytes,
      secretKey: secretKey,
      nonce: nonce,
    );

    // Web Crypto expects ciphertext || 16-byte GCM authentication tag.
    final combined = Uint8List.fromList([
      ...secretBox.cipherText,
      ...secretBox.mac.bytes,
    ]);

    final sha256Hash = await Sha256().hash(combined);
    final sha256Hex = sha256Hash.bytes
        .map((b) => b.toRadixString(16).padLeft(2, '0'))
        .join();

    final pages = (bookPayloadV1['pages'] as List<dynamic>? ?? []);
    final chapters = (bookPayloadV1['chapters'] as List<dynamic>? ?? []);

    final envelope = {
      'format': 'chithrika-cpbk',
      'packageVersion': 1,
      'cipher': 'AES-256-GCM',
      'ivBase64': base64Encode(nonce),
      'ciphertextBase64': base64Encode(combined),
      'ciphertextSha256': sha256Hex,
      'pageCount': pages.length,
      'chapterCount': chapters.length,
      'byteLength': combined.length,
      'settings': bookPayloadV1['settings'] ??
          {
            'layout': 'spread',
            'paperTone': 'obsidian',
            'aspectRatio': '3:4',
            'direction': 'ltr',
            'showPageNumbers': true,
          },
      'createdAt': DateTime.now().toUtc().toIso8601String(),
    };

    final uri = Uri.parse('${apiBaseUrl.replaceAll(RegExp(r'/+$'), '')}/api/publish/books');
    final response = await http.post(
      uri,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'title': bookPayloadV1['title'],
        'description': description,
        'category': category,
        'language': language,
        'tags': tags,
        'visibility': isUnlisted ? 'unlisted' : 'public',
        'coverDataUrl': coverDataUrl,
        'encryptedPackage': envelope,
        'author': {
          'displayName': authorDisplayName,
          if (authorBio != null && authorBio.isNotEmpty) 'bio': authorBio,
          if (authorEmail != null && authorEmail.isNotEmpty) 'email': authorEmail,
          if (authorPhone != null && authorPhone.isNotEmpty) 'phone': authorPhone,
          if (authorWhatsapp != null && authorWhatsapp.isNotEmpty) 'whatsapp': authorWhatsapp,
          'preferredMethod': preferredContactMethod,
          'makeContactPublic': makeContactPublic,
          if (socialLinks != null && socialLinks.isNotEmpty) 'socialLinks': socialLinks,
        },
      }),
    );

    final body = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201) {
      throw Exception(body['error'] ?? 'Publishing failed (${response.statusCode}).');
    }

    final bookId = body['bookId'] as String;
    final keyFragment = base64UrlEncode(secretKeyBytes).replaceAll('=', '');
    final shareUrl = '${webBaseUrl.replaceAll(RegExp(r'/+$'), '')}/read/$bookId#k=$keyFragment';

    return ChithrikaPublishResult(
      bookId: bookId,
      shareUrl: shareUrl,
      managementToken: body['managementToken'] as String,
      recoveryCode: body['recoveryCode'] as String,
      ciphertextSha256: body['ciphertextSha256'] as String,
      encryptedSizeBytes: body['encryptedSizeBytes'] as int,
    );
  }
}
