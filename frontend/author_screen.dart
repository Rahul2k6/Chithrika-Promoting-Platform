import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../widgets/magazine_flip_book.dart';

// Packages used in pubspec.yaml:
//   supabase_flutter  (already integrated via your SignInScreen)
//   http              (Cloudflare Worker storage & analytics API)
//   file_picker       (uses await file.readAsBytes() — compatible with v12+)
//   pdf, printing     (themed PDF export & share)
//   audioplayers      (natural built-in page-shift sounds)
//
// Split architecture:
//   * Supabase (public.novel_desk_books with owner-only RLS) manages the author's
//     Novel Desk library, drafts, publish metadata, and visibility settings.
//   * Cloudflare Worker (R2 bucket BOOKS + D1 chithrika-db) stores published
//     book files, covers, public/private delivery, and IP-hashed analytics.

const _authorBlack = Color(0xFF0F0F11);
const _authorSurface = Color(0xFF19191C);
const _authorBorder = Color(0xFF34343B);
const _authorGold = Color(0xFFD5AF76);
const _authorMuted = Color(0xFF9E9B95);

const _maxImageBytes = 5 * 1024 * 1024;
const _publicBaseUrl = 'https://chithrika.netlify.app';
const _workerApiBaseUrl = 'https://chithrika-api.vidhviit-api-2027.workers.dev';
const _novelDeskTable = 'novel_desk_books';

const _bookCategories = <String>[
  'Screenplay',
  'Short Story',
  'Poetry',
  'Cinema Essay',
  'Visual Novel',
  'Storyboard Book',
  'Documentary Notes',
  'Fiction',
  'Non-Fiction',
  'Photography Zine',
];

const _bookLanguages = <String>[
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Malayalam',
  'Kannada',
  'Spanish',
  'French',
  'Japanese',
  'Other',
];

enum _LibraryFilter { all, drafts, publicBooks, privateBooks }

enum _PaperTheme {
  coffee('coffee', 'Coffee Vintage'),
  ivory('ivory', 'Classic Ivory'),
  parchment('parchment', 'Natural Parchment'),
  obsidian('obsidian', 'Obsidian');

  const _PaperTheme(this.id, this.label);

  final String id;
  final String label;

  static _PaperTheme fromRaw(dynamic raw) {
    final value = (raw ?? '').toString().trim().toLowerCase();
    for (final theme in _PaperTheme.values) {
      if (theme.id == value) return theme;
    }
    return _PaperTheme.ivory;
  }

  _PaperPalette get palette {
    switch (this) {
      case _PaperTheme.coffee:
        return const _PaperPalette(
          paper: Color(0xFFE7D3B3),
          paperEdge: Color(0xFFC39E71),
          paperHighlight: Color(0xFFF3E4CA),
          ink: Color(0xFF2B1C10),
          muted: Color(0xFF6B4E35),
          border: Color(0xFFA68156),
          coverBg: Color(0xFF24170E),
          coverAccent: Color(0xFFD9AE73),
          coverText: Color(0xFFF3E6CF),
          coverMuted: Color(0xFFBBA183),
          spineShadow: Color(0x3D2E1A0B),
          edgeSheen: Color(0x1FF7EAD1),
          pdfPaper: PdfColor.fromInt(0xFFE7D3B3),
          pdfEdge: PdfColor.fromInt(0xFF9C764B),
          pdfInk: PdfColor.fromInt(0xFF2B1C10),
          pdfMuted: PdfColor.fromInt(0xFF6B4E35),
          pdfAccent: PdfColor.fromInt(0xFF7C512B),
        );
      case _PaperTheme.ivory:
        return const _PaperPalette(
          paper: Color(0xFFFAF7F0),
          paperEdge: Color(0xFFEFE9DC),
          paperHighlight: Color(0xFFFFFFFF),
          ink: Color(0xFF1E1D1B),
          muted: Color(0xFF6A6459),
          border: Color(0xFFD8D0C2),
          coverBg: Color(0xFF171513),
          coverAccent: Color(0xFFD5AF76),
          coverText: Color(0xFFFBF8F1),
          coverMuted: Color(0xFF9E9B95),
          spineShadow: Color(0x21000000),
          edgeSheen: Color(0x29FFFFFF),
          pdfPaper: PdfColor.fromInt(0xFFFAF7F0),
          pdfEdge: PdfColor.fromInt(0xFFD8D0C2),
          pdfInk: PdfColor.fromInt(0xFF1E1D1B),
          pdfMuted: PdfColor.fromInt(0xFF6A6459),
          pdfAccent: PdfColor.fromInt(0xFFB08444),
        );
      case _PaperTheme.parchment:
        return const _PaperPalette(
          paper: Color(0xFFF2E6C9),
          paperEdge: Color(0xFFE0CCA2),
          paperHighlight: Color(0xFFF9F1DC),
          ink: Color(0xFF2D2316),
          muted: Color(0xFF6E5B42),
          border: Color(0xFFC9B58C),
          coverBg: Color(0xFF231C13),
          coverAccent: Color(0xFFD8B26E),
          coverText: Color(0xFFF6EEDB),
          coverMuted: Color(0xFFB5A488),
          spineShadow: Color(0x2B241A0C),
          edgeSheen: Color(0x24FFF8E6),
          pdfPaper: PdfColor.fromInt(0xFFF2E6C9),
          pdfEdge: PdfColor.fromInt(0xFFC4AF84),
          pdfInk: PdfColor.fromInt(0xFF2D2316),
          pdfMuted: PdfColor.fromInt(0xFF6E5B42),
          pdfAccent: PdfColor.fromInt(0xFF9B7233),
        );
      case _PaperTheme.obsidian:
        return const _PaperPalette(
          paper: Color(0xFF151413),
          paperEdge: Color(0xFF0E0D0C),
          paperHighlight: Color(0xFF1E1C1A),
          ink: Color(0xFFECE5D8),
          muted: Color(0xFFA09686),
          border: Color(0xFF3A342C),
          coverBg: Color(0xFF0E0D0C),
          coverAccent: Color(0xFFD5AF76),
          coverText: Color(0xFFF5EFE3),
          coverMuted: Color(0xFF9E9587),
          spineShadow: Color(0x66000000),
          edgeSheen: Color(0x14D5AF76),
          pdfPaper: PdfColor.fromInt(0xFF151413),
          pdfEdge: PdfColor.fromInt(0xFF3A342C),
          pdfInk: PdfColor.fromInt(0xFFECE5D8),
          pdfMuted: PdfColor.fromInt(0xFFA09686),
          pdfAccent: PdfColor.fromInt(0xFFD5AF76),
        );
    }
  }
}

class _PaperPalette {
  const _PaperPalette({
    required this.paper,
    required this.paperEdge,
    required this.paperHighlight,
    required this.ink,
    required this.muted,
    required this.border,
    required this.coverBg,
    required this.coverAccent,
    required this.coverText,
    required this.coverMuted,
    required this.spineShadow,
    required this.edgeSheen,
    required this.pdfPaper,
    required this.pdfEdge,
    required this.pdfInk,
    required this.pdfMuted,
    required this.pdfAccent,
  });

  final Color paper;
  final Color paperEdge;
  final Color paperHighlight;
  final Color ink;
  final Color muted;
  final Color border;
  final Color coverBg;
  final Color coverAccent;
  final Color coverText;
  final Color coverMuted;
  final Color spineShadow;
  final Color edgeSheen;

  final PdfColor pdfPaper;
  final PdfColor pdfEdge;
  final PdfColor pdfInk;
  final PdfColor pdfMuted;
  final PdfColor pdfAccent;
}

class _BookAnalytics {
  const _BookAnalytics({
    this.uniqueViewers = 0,
    this.totalViews = 0,
    this.totalPagesViewed = 0,
    this.uniquePagesSeen = 0,
    this.avgPagesPerViewer = 0,
    this.lastViewedAt,
  });

  final int uniqueViewers;
  final int totalViews;
  final int totalPagesViewed;
  final int uniquePagesSeen;
  final double avgPagesPerViewer;
  final String? lastViewedAt;

  factory _BookAnalytics.fromJson(Map<String, dynamic> json) {
    return _BookAnalytics(
      uniqueViewers: (json['uniqueViewers'] is num)
          ? (json['uniqueViewers'] as num).toInt()
          : 0,
      totalViews:
          (json['totalViews'] is num) ? (json['totalViews'] as num).toInt() : 0,
      totalPagesViewed: (json['totalPagesViewed'] is num)
          ? (json['totalPagesViewed'] as num).toInt()
          : 0,
      uniquePagesSeen: (json['uniquePagesSeen'] is num)
          ? (json['uniquePagesSeen'] as num).toInt()
          : 0,
      avgPagesPerViewer: (json['avgPagesPerViewer'] is num)
          ? (json['avgPagesPerViewer'] as num).toDouble()
          : 0,
      lastViewedAt: json['lastViewedAt']?.toString(),
    );
  }
}

/// Synthesizes three gentle, subtly different paper-shift WAV sounds in memory
/// so natural page-turn audio works out of the box without bundling MP3 assets.
class _PageTurnSoundEngine {
  AudioPlayer? _player;
  List<Uint8List>? _variants;
  int _cursor = 0;

  void _ensureReady() {
    _player ??= AudioPlayer();
    _variants ??= <Uint8List>[
      _buildPaperRustleWav(durationMs: 160, seed: 11, brightFactor: 0.72),
      _buildPaperRustleWav(durationMs: 185, seed: 29, brightFactor: 0.64),
      _buildPaperRustleWav(durationMs: 150, seed: 47, brightFactor: 0.78),
    ];
  }

  Future<void> playShift() async {
    try {
      _ensureReady();
      final variants = _variants!;
      final bytes = variants[_cursor % variants.length];
      _cursor++;
      final player = _player!;
      await player.stop();
      await player.setVolume(0.55);
      await player.play(BytesSource(bytes, mimeType: 'audio/wav'));
    } catch (_) {
      // Never interrupt reading if audio playback is unavailable on the device.
    }
  }

  void dispose() {
    _player?.dispose();
    _player = null;
  }

  static Uint8List _buildPaperRustleWav({
    required int durationMs,
    required int seed,
    required double brightFactor,
  }) {
    const sampleRate = 22050;
    final sampleCount = (sampleRate * durationMs) ~/ 1000;
    final pcm = Int16List(sampleCount);
    final rng = math.Random(seed);

    double lp = 0;
    double prevLp = 0;
    double peak = 0.0001;
    final raw = Float64List(sampleCount);

    for (var i = 0; i < sampleCount; i++) {
      final t = i / (sampleCount - 1);
      final attack = math.pow(t, 0.75).toDouble();
      final release = math.pow(1.0 - t, 1.85).toDouble();
      final env = math.sin(math.pi * t) * attack * release;

      final white = rng.nextDouble() * 2.0 - 1.0;
      lp += (white - lp) * (0.18 + brightFactor * 0.22);
      final band = lp - prevLp * 0.72;
      prevLp = lp;

      final flutter = 1.0 + 0.18 * math.sin(t * math.pi * 3.0);
      final sample = band * env * flutter;
      raw[i] = sample;
      final abs = sample.abs();
      if (abs > peak) peak = abs;
    }

    const targetGain = 0.18;
    for (var i = 0; i < sampleCount; i++) {
      final normalized = (raw[i] / peak) * targetGain;
      pcm[i] = (normalized.clamp(-1.0, 1.0) * 32767).round();
    }

    final dataSize = sampleCount * 2;
    final byteData = ByteData(44 + dataSize);

    void writeAscii(int offset, String value) {
      for (var i = 0; i < value.length; i++) {
        byteData.setUint8(offset + i, value.codeUnitAt(i));
      }
    }

    writeAscii(0, 'RIFF');
    byteData.setUint32(4, 36 + dataSize, Endian.little);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    byteData.setUint32(16, 16, Endian.little);
    byteData.setUint16(20, 1, Endian.little);
    byteData.setUint16(22, 1, Endian.little);
    byteData.setUint32(24, sampleRate, Endian.little);
    byteData.setUint32(28, sampleRate * 2, Endian.little);
    byteData.setUint16(32, 2, Endian.little);
    byteData.setUint16(34, 16, Endian.little);
    writeAscii(36, 'data');
    byteData.setUint32(40, dataSize, Endian.little);

    for (var i = 0; i < sampleCount; i++) {
      byteData.setInt16(44 + i * 2, pcm[i], Endian.little);
    }

    return byteData.buffer.asUint8List();
  }
}

class AuthorScreen extends StatefulWidget {
  const AuthorScreen({
    super.key,
    this.onPlayPageRustle,
    this.client,
  });

  /// Optional audio hook triggered when a page turn completes.
  /// If omitted, a natural built-in paper-shift sound plays automatically.
  final VoidCallback? onPlayPageRustle;

  /// Optional Supabase client from your existing app sign-in flow.
  /// If omitted, defaults automatically to `Supabase.instance.client`.
  final SupabaseClient? client;

  @override
  State<AuthorScreen> createState() => _AuthorScreenState();
}

class _AuthorScreenState extends State<AuthorScreen> {
  final _PageTurnSoundEngine _soundEngine = _PageTurnSoundEngine();
  final Map<String, _BookAnalytics> _analyticsByBookId =
      <String, _BookAnalytics>{};

  List<Map<String, dynamic>> _books = <Map<String, dynamic>>[];
  Map<String, dynamic>? _book;

  final TextEditingController _titleController = TextEditingController();
  final TextEditingController _subtitleController = TextEditingController();
  final TextEditingController _authorController = TextEditingController();
  final TextEditingController _endNoteController = TextEditingController();
  final TextEditingController _chapterTitleController = TextEditingController();
  final TextEditingController _bodyController = TextEditingController();

  Timer? _saveTimer;
  Uint8List? _cachedFallbackCoverPng;

  _LibraryFilter _filter = _LibraryFilter.all;
  int _chapterIndex = 0;
  int _flipPageIndex = 0;

  bool _loading = true;
  bool _saving = false;
  bool _syncError = false;
  bool _flipPreview = false;
  bool _landscapePreview = false;
  bool _soundEnabled = true;
  bool _bold = false;
  bool _italic = false;

  _PaperTheme _paperTheme = _PaperTheme.ivory;

  bool get _desktop => MediaQuery.sizeOf(context).width >= 920;

  SupabaseClient? get _supabase {
    if (widget.client != null) return widget.client;
    try {
      return Supabase.instance.client;
    } catch (_) {
      return null;
    }
  }

  User? get _currentUser => _supabase?.auth.currentUser;

  String get _defaultAuthorName {
    final user = _currentUser;
    if (user == null) return '';
    final meta = user.userMetadata;
    final fromMeta = (meta?['full_name'] ?? meta?['name'] ?? '').toString().trim();
    if (fromMeta.isNotEmpty) return fromMeta;
    final email = (user.email ?? '').trim();
    if (email.contains('@')) return email.split('@').first;
    return '';
  }

  List<Map<String, dynamic>> get _chapters {
    final raw = _book?['chapters'];
    if (raw is! List) return <Map<String, dynamic>>[];
    return raw
        .whereType()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();
  }

  Map<String, dynamic>? get _currentChapter {
    final chapters = _chapters;
    if (_chapterIndex < 0 || _chapterIndex >= chapters.length) return null;
    return chapters[_chapterIndex];
  }

  List<Map<String, dynamic>> get _filteredBooks {
    switch (_filter) {
      case _LibraryFilter.all:
        return _books;
      case _LibraryFilter.drafts:
        return _books
            .where((b) => (b['status'] ?? 'draft').toString() != 'published')
            .toList();
      case _LibraryFilter.publicBooks:
        return _books
            .where(
              (b) =>
                  b['status'] == 'published' &&
                  (b['visibility'] ?? 'public') == 'public',
            )
            .toList();
      case _LibraryFilter.privateBooks:
        return _books
            .where(
              (b) => b['status'] == 'published' && b['visibility'] == 'private',
            )
            .toList();
    }
  }

  @override
  void initState() {
    super.initState();
    unawaited(_loadBooks());
  }

  @override
  void dispose() {
    _saveTimer?.cancel();
    if (_landscapePreview) {
      unawaited(_restorePortraitAndSystemUi());
    }
    _soundEngine.dispose();
    _titleController.dispose();
    _subtitleController.dispose();
    _authorController.dispose();
    _endNoteController.dispose();
    _chapterTitleController.dispose();
    _bodyController.dispose();
    super.dispose();
  }

  void _message(String value) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(value), behavior: SnackBarBehavior.floating),
    );
  }

  String _publicBookUrl(String cfBookId) => '$_publicBaseUrl/read/$cfBookId';

  String _privateShareUrl(String shareToken) =>
      '$_publicBaseUrl/read/private?token=${Uri.encodeQueryComponent(shareToken)}';

  String _bookShareLink(Map<String, dynamic> book) {
    final readUrl = (book['readUrl'] ?? '').toString().trim();
    if (readUrl.isNotEmpty) return readUrl;
    final isPrivate = book['visibility'] == 'private';
    final shareToken = (book['shareToken'] ?? '').toString().trim();
    final cfBookId = (book['cfBookId'] ?? '').toString().trim();
    if (isPrivate && shareToken.isNotEmpty) return _privateShareUrl(shareToken);
    if (!isPrivate && cfBookId.isNotEmpty) return _publicBookUrl(cfBookId);
    return '';
  }

  String _detectImageMime(Uint8List bytes) {
    if (bytes.length >= 8 &&
        bytes[0] == 0x89 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x4E &&
        bytes[3] == 0x47) {
      return 'image/png';
    }
    if (bytes.length >= 12 &&
        bytes[0] == 0x52 &&
        bytes[1] == 0x49 &&
        bytes[2] == 0x46 &&
        bytes[3] == 0x46 &&
        bytes[8] == 0x57 &&
        bytes[9] == 0x45 &&
        bytes[10] == 0x42 &&
        bytes[11] == 0x50) {
      return 'image/webp';
    }
    return 'image/jpeg';
  }

  String _bytesToDataUrl(Uint8List bytes) {
    final mime = _detectImageMime(bytes);
    return 'data:$mime;base64,${base64Encode(bytes)}';
  }

  /// Generates a clean dark-and-gold minimal PNG cover in pure Dart (works on
  /// Android, iOS, desktop, and web) if the author publishes without custom art.
  Uint8List _fallbackCoverPngBytes() {
    if (_cachedFallbackCoverPng != null) return _cachedFallbackCoverPng!;
    const width = 96;
    const height = 128;

    // Raw RGBA scanlines with filter byte 0 per row.
    final raw = Uint8List(height * (1 + width * 4));
    for (var y = 0; y < height; y++) {
      final rowStart = y * (1 + width * 4);
      raw[rowStart] = 0; // filter: None
      for (var x = 0; x < width; x++) {
        final onOuterBorder =
            x >= 6 && x <= width - 7 && y >= 6 && y <= height - 7;
        final isBorder = onOuterBorder &&
            (x == 6 || x == width - 7 || y == 6 || y == height - 7);
        final isInnerLine = y == height ~/ 2 && x >= 24 && x <= width - 25;
        final p = rowStart + 1 + x * 4;
        if (isBorder || isInnerLine) {
          raw[p] = 0xD5;
          raw[p + 1] = 0xAF;
          raw[p + 2] = 0x76;
          raw[p + 3] = 0xFF;
        } else {
          raw[p] = 0x17;
          raw[p + 1] = 0x15;
          raw[p + 2] = 0x13;
          raw[p + 3] = 0xFF;
        }
      }
    }

    // Wrap raw scanlines in a valid zlib stream using uncompressed DEFLATE blocks.
    final zlibOut = BytesBuilder();
    zlibOut.add(const <int>[0x78, 0x01]);
    var offset = 0;
    while (offset < raw.length) {
      final chunkLen = math.min(65535, raw.length - offset);
      final isFinal = offset + chunkLen >= raw.length ? 1 : 0;
      zlibOut.addByte(isFinal);
      zlibOut.addByte(chunkLen & 0xFF);
      zlibOut.addByte((chunkLen >> 8) & 0xFF);
      final nlen = (~chunkLen) & 0xFFFF;
      zlibOut.addByte(nlen & 0xFF);
      zlibOut.addByte((nlen >> 8) & 0xFF);
      zlibOut.add(Uint8List.sublistView(raw, offset, offset + chunkLen));
      offset += chunkLen;
    }

    // Adler-32 checksum
    var s1 = 1;
    var s2 = 0;
    for (final b in raw) {
      s1 = (s1 + b) % 65521;
      s2 = (s2 + s1) % 65521;
    }
    final adler = ((s2 << 16) | s1) & 0xFFFFFFFF;
    final adlerBytes = ByteData(4)..setUint32(0, adler, Endian.big);
    zlibOut.add(adlerBytes.buffer.asUint8List());

    final idatData = zlibOut.toBytes();

    Uint8List chunk(String type, Uint8List data) {
      final out = ByteData(12 + data.length);
      out.setUint32(0, data.length, Endian.big);
      final typeBytes = ascii.encode(type);
      for (var i = 0; i < 4; i++) {
        out.setUint8(4 + i, typeBytes[i]);
      }
      for (var i = 0; i < data.length; i++) {
        out.setUint8(8 + i, data[i]);
      }
      // CRC-32 over type + data
      var crc = 0xFFFFFFFF;
      for (var i = 4; i < 8 + data.length; i++) {
        crc ^= out.getUint8(i);
        for (var bit = 0; bit < 8; bit++) {
          crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320 : crc >> 1;
        }
      }
      out.setUint32(8 + data.length, crc ^ 0xFFFFFFFF, Endian.big);
      return out.buffer.asUint8List();
    }

    final ihdr = ByteData(13)
      ..setUint32(0, width, Endian.big)
      ..setUint32(4, height, Endian.big)
      ..setUint8(8, 8) // bit depth
      ..setUint8(9, 6) // RGBA
      ..setUint8(10, 0)
      ..setUint8(11, 0)
      ..setUint8(12, 0);

    final png = BytesBuilder()
      ..add(const <int>[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
      ..add(chunk('IHDR', ihdr.buffer.asUint8List()))
      ..add(chunk('IDAT', idatData))
      ..add(chunk('IEND', Uint8List(0)));

    _cachedFallbackCoverPng = png.toBytes();
    return _cachedFallbackCoverPng!;
  }

  String _coverDataUrlForBook(Map<String, dynamic> book) {
    final coverBytes = _decodeImage(book['coverImage']);
    if (coverBytes != null && coverBytes.isNotEmpty) {
      return _bytesToDataUrl(coverBytes);
    }
    return 'data:image/png;base64,${base64Encode(_fallbackCoverPngBytes())}';
  }

  List<Map<String, dynamic>> _normaliseChapters(dynamic raw) {
    if (raw is! List) {
      return <Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'ch_1',
          'title': 'Chapter I',
          'body': '',
          'images': <dynamic>[],
        },
      ];
    }
    final chapters = raw.whereType().toList().asMap().entries.map((entry) {
      final idx = entry.key;
      final chapter = Map<String, dynamic>.from(entry.value);
      chapter['id'] = (chapter['id'] ?? 'ch_${idx + 1}').toString();
      chapter['title'] = (chapter['title'] ?? 'Untitled Chapter').toString();
      chapter['body'] = (chapter['body'] ?? '').toString();
      if (chapter['images'] is! List) {
        chapter['images'] = <dynamic>[];
      }
      return chapter;
    }).toList();
    if (chapters.isEmpty) {
      chapters.add(<String, dynamic>{
        'id': 'ch_1',
        'title': 'Chapter I',
        'body': '',
        'images': <dynamic>[],
      });
    }
    return chapters;
  }

  Map<String, dynamic> _normaliseBook(Map<String, dynamic> raw) {
    final book = Map<String, dynamic>.from(raw);
    book['id'] = (book['id'] ?? '').toString();
    book['title'] = (book['title'] ?? 'Untitled Novel').toString();
    book['subtitle'] = (book['subtitle'] ?? '').toString();
    book['description'] = (book['description'] ?? '').toString();
    book['author'] = (book['author'] ?? book['author_name'] ?? '').toString();
    book['authorBio'] =
        (book['authorBio'] ?? book['author_bio'] ?? '').toString();
    book['category'] = _bookCategories.contains(book['category'])
        ? book['category']
        : 'Fiction';
    book['language'] = _bookLanguages.contains(book['language'])
        ? book['language']
        : 'English';
    book['endNote'] =
        (book['endNote'] ?? book['end_note'] ?? 'THE END').toString();
    book['paperTheme'] = _PaperTheme.fromRaw(
      book['paperTheme'] ?? book['paper_theme'] ?? book['paperTone'],
    ).id;
    book['status'] = (book['status'] ?? 'draft').toString();
    book['visibility'] =
        (book['visibility'] ?? 'public') == 'private' ? 'private' : 'public';
    book['pricingMode'] =
        (book['pricingMode'] ?? book['pricing_mode'] ?? 'free') == 'paid'
            ? 'paid'
            : 'free';
    final rawPrice = book['priceCents'] ?? book['price_cents'];
    book['priceCents'] = rawPrice is num ? rawPrice.toInt() : 0;
    book['currency'] = (book['currency'] ?? 'INR').toString();
    book['cfBookId'] = (book['cfBookId'] ?? book['cf_book_id'] ?? '').toString();
    book['cfManagementToken'] =
        (book['cfManagementToken'] ?? book['cf_management_token'] ?? '')
            .toString();
    book['cfRecoveryCode'] =
        (book['cfRecoveryCode'] ?? book['cf_recovery_code'] ?? '').toString();
    book['shareToken'] =
        (book['shareToken'] ?? book['share_token'] ?? '').toString();
    book['readUrl'] = (book['readUrl'] ?? book['read_url'] ?? '').toString();
    book['coverUrl'] = (book['coverUrl'] ?? book['cover_url'] ?? '').toString();
    book['coverImage'] = book['coverImage'] ?? book['cover_base64'];
    final rawPageCount = book['pageCount'] ?? book['page_count'];
    book['pageCount'] = rawPageCount is num ? rawPageCount.toInt() : 0;
    final rawChapterCount = book['chapterCount'] ?? book['chapter_count'];
    book['chapterCount'] =
        rawChapterCount is num ? rawChapterCount.toInt() : 0;
    book['publishedAt'] =
        (book['publishedAt'] ?? book['published_at'] ?? '').toString();
    book['chapters'] = _normaliseChapters(
      book['chapters'] ?? book['chapters_json'],
    );
    return book;
  }

  Map<String, dynamic> _toSupabaseRow(Map<String, dynamic> book) {
    final chapters = _normaliseChapters(book['chapters']);
    final cfBookId = (book['cfBookId'] ?? '').toString().trim();
    final cfMgmtToken = (book['cfManagementToken'] ?? '').toString().trim();
    final cfRecCode = (book['cfRecoveryCode'] ?? '').toString().trim();
    final shareToken = (book['shareToken'] ?? '').toString().trim();
    final readUrl = (book['readUrl'] ?? '').toString().trim();
    final coverUrl = (book['coverUrl'] ?? '').toString().trim();
    final publishedAt = (book['publishedAt'] ?? '').toString().trim();
    final coverImage = book['coverImage'];

    return <String, dynamic>{
      'title': (book['title'] ?? 'Untitled Novel').toString().trim().isEmpty
          ? 'Untitled Novel'
          : (book['title'] ?? 'Untitled Novel').toString().trim(),
      'subtitle': (book['subtitle'] ?? '').toString(),
      'description': (book['description'] ?? '').toString(),
      'author_name': (book['author'] ?? '').toString(),
      'author_bio': (book['authorBio'] ?? '').toString(),
      'category': _bookCategories.contains(book['category'])
          ? book['category']
          : 'Fiction',
      'language': _bookLanguages.contains(book['language'])
          ? book['language']
          : 'English',
      'end_note': (book['endNote'] ?? 'THE END').toString(),
      'paper_theme': _PaperTheme.fromRaw(book['paperTheme']).id,
      'status': (book['status'] ?? 'draft').toString(),
      'visibility':
          book['visibility'] == 'private' ? 'private' : 'public',
      'pricing_mode': book['pricingMode'] == 'paid' ? 'paid' : 'free',
      'price_cents':
          book['priceCents'] is num ? (book['priceCents'] as num).toInt() : 0,
      'currency': (book['currency'] ?? 'INR').toString(),
      'cf_book_id': cfBookId.isEmpty ? null : cfBookId,
      'cf_management_token': cfMgmtToken.isEmpty ? null : cfMgmtToken,
      'cf_recovery_code': cfRecCode.isEmpty ? null : cfRecCode,
      'share_token': shareToken.isEmpty ? null : shareToken,
      'read_url': readUrl.isEmpty ? null : readUrl,
      'cover_url': coverUrl.isEmpty ? null : coverUrl,
      'cover_base64':
          coverImage is String && coverImage.isNotEmpty ? coverImage : null,
      'page_count':
          book['pageCount'] is num ? (book['pageCount'] as num).toInt() : 0,
      'chapter_count': chapters.length,
      'chapters_json': chapters,
      'published_at': publishedAt.isEmpty ? null : publishedAt,
    };
  }

  Future<void> _loadBooks() async {
    final supabase = _supabase;
    final user = _currentUser;
    if (supabase == null || user == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }

    setState(() {
      _loading = true;
      _syncError = false;
    });

    try {
      final rows = await supabase
          .from(_novelDeskTable)
          .select()
          .eq('user_id', user.id)
          .order('updated_at', ascending: false);

      final books = rows
          .whereType<Map>()
          .map((row) => _normaliseBook(Map<String, dynamic>.from(row)))
          .toList();

      if (!mounted) return;
      setState(() {
        _books = books;
        _loading = false;
      });
      unawaited(_refreshAllAnalytics(books));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _syncError = true;
      });
      _message('Could not load your Novel Desk from Supabase.');
    }
  }

  Future<void> _refreshAllAnalytics(List<Map<String, dynamic>> books) async {
    for (final book in books) {
      final cfBookId = (book['cfBookId'] ?? '').toString().trim();
      if (cfBookId.isEmpty) continue;
      unawaited(_fetchAnalyticsForBook(book));
    }
  }

  Future<_BookAnalytics?> _fetchAnalyticsForBook(
    Map<String, dynamic> book,
  ) async {
    final cfBookId = (book['cfBookId'] ?? '').toString().trim();
    if (cfBookId.isEmpty) return null;
    final shareToken = (book['shareToken'] ?? '').toString().trim();
    final isPrivate = book['visibility'] == 'private';

    final uri = Uri.parse(
      '$_workerApiBaseUrl/api/publish/books/${Uri.encodeComponent(cfBookId)}/analytics'
      '${isPrivate && shareToken.isNotEmpty ? '?token=${Uri.encodeQueryComponent(shareToken)}' : ''}',
    );

    try {
      final res = await http.get(uri).timeout(const Duration(seconds: 10));
      if (res.statusCode != 200) return null;
      final decoded = jsonDecode(res.body);
      if (decoded is! Map || decoded['analytics'] is! Map) return null;
      final analytics = _BookAnalytics.fromJson(
        Map<String, dynamic>.from(decoded['analytics'] as Map),
      );
      if (mounted) {
        setState(() => _analyticsByBookId[cfBookId] = analytics);
      }
      return analytics;
    } catch (_) {
      return null;
    }
  }

  Future<bool> _saveBook(
    Map<String, dynamic> target, {
    bool showMessage = false,
  }) async {
    final supabase = _supabase;
    final user = _currentUser;
    final bookId = (target['id'] ?? '').toString();
    if (supabase == null || user == null || bookId.isEmpty) return false;

    if (mounted) setState(() => _saving = true);
    try {
      final payload = _toSupabaseRow(target);
      final updatedRow = await supabase
          .from(_novelDeskTable)
          .update(payload)
          .eq('id', bookId)
          .eq('user_id', user.id)
          .select()
          .single();

      final normalised = _normaliseBook(Map<String, dynamic>.from(updatedRow));
      if (!mounted) return true;
      setState(() {
        final idx = _books.indexWhere((b) => b['id'] == bookId);
        if (idx >= 0) {
          _books[idx] = normalised;
        }
        if (_book?['id'] == bookId) {
          _book = normalised;
        }
        _syncError = false;
      });
      if (showMessage) _message('Saved to Supabase.');
      return true;
    } catch (_) {
      if (mounted) setState(() => _syncError = true);
      if (showMessage) {
        _message('Could not save right now. Check your connection.');
      }
      return false;
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _syncControllersToBook() {
    if (_book == null) return;
    final chapters = _chapters;
    if (_chapterIndex >= 0 && _chapterIndex < chapters.length) {
      chapters[_chapterIndex]['title'] = _chapterTitleController.text;
      chapters[_chapterIndex]['body'] = _bodyController.text;
      _book!['chapters'] = chapters;
    }
    _book!['title'] = _titleController.text;
    _book!['subtitle'] = _subtitleController.text;
    _book!['author'] = _authorController.text;
    _book!['endNote'] = _endNoteController.text;
    _book!['paperTheme'] = _paperTheme.id;
  }

  void _scheduleSave() {
    _saveTimer?.cancel();
    _saveTimer = Timer(const Duration(milliseconds: 900), () async {
      if (_book == null) return;
      _syncControllersToBook();
      await _saveBook(_book!);
    });
  }

  Future<void> _setPaperTheme(_PaperTheme theme) async {
    if (_book == null) return;
    _saveTimer?.cancel();
    setState(() => _paperTheme = theme);
    _syncControllersToBook();
    await _saveBook(_book!);
  }

  List<Map<String, dynamic>> _chaptersForWorker(Map<String, dynamic> book) {
    final chapters = _normaliseChapters(book['chapters']);
    return chapters.map((ch) {
      final rawImages = ch['images'] is List ? ch['images'] as List : const [];
      final workerImages = <Map<String, dynamic>>[];
      for (final img in rawImages) {
        if (img is Map) {
          final existingDataUrl = (img['dataUrl'] ?? '').toString();
          if (existingDataUrl.startsWith('data:image/')) {
            workerImages.add(<String, dynamic>{
              'name': (img['name'] ?? ch['title'] ?? 'Illustration').toString(),
              'dataUrl': existingDataUrl,
            });
            continue;
          }
          final bytes = _decodeImage(img);
          if (bytes != null && bytes.isNotEmpty) {
            workerImages.add(<String, dynamic>{
              'name': (img['name'] ?? ch['title'] ?? 'Illustration').toString(),
              'dataUrl': _bytesToDataUrl(bytes),
            });
          }
        }
      }
      return <String, dynamic>{
        'id': (ch['id'] ?? 'ch_1').toString(),
        'title': (ch['title'] ?? 'Untitled Chapter').toString(),
        'body': (ch['body'] ?? '').toString(),
        'images': workerImages,
      };
    }).toList();
  }

  String _extractWorkerError(http.Response response, String fallback) {
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['error'] != null) {
        return decoded['error'].toString();
      }
    } catch (_) {}
    return fallback;
  }

  Future<Map<String, dynamic>> _publishOrUpdateCloudflare(
    Map<String, dynamic> targetBook,
    _PublishFormValue form,
  ) async {
    final isPrivate = form.visibility == 'private';
    final cfBookId = (targetBook['cfBookId'] ?? '').toString().trim();
    final cfMgmtToken =
        (targetBook['cfManagementToken'] ?? '').toString().trim();
    final subtitle = (targetBook['subtitle'] ?? '').toString().trim();
    final endNote = (targetBook['endNote'] ?? 'THE END').toString().trim();
    final paperTheme = _PaperTheme.fromRaw(targetBook['paperTheme']).id;

    final workerContent = <String, dynamic>{
      'chapters': _chaptersForWorker(targetBook),
      'paperTone': paperTheme,
      'settings': <String, dynamic>{
        'layout': 'spread',
        'paperTone': paperTheme,
        'showPageNumbers': true,
      },
    };

    final coverDataUrl = _coverDataUrlForBook(targetBook);

    if (cfBookId.isNotEmpty && cfMgmtToken.isNotEmpty) {
      final patchUri = Uri.parse(
        '$_workerApiBaseUrl/api/publish/manage/books/${Uri.encodeComponent(cfBookId)}',
      );
      final res = await http
          .patch(
            patchUri,
            headers: <String, String>{
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $cfMgmtToken',
            },
            body: jsonEncode(<String, dynamic>{
              'title': form.title,
              'subtitle': subtitle,
              'description': form.description,
              'endNote': endNote.isEmpty ? 'THE END' : endNote,
              'category': form.category,
              'language': form.language,
              'visibility': isPrivate ? 'private' : 'public',
              'status': 'published',
              'paperTheme': paperTheme,
              'coverDataUrl': coverDataUrl,
              'author': <String, dynamic>{
                'displayName': form.authorName,
                'bio': form.authorBio,
              },
              'content': workerContent,
            }),
          )
          .timeout(const Duration(seconds: 45));

      if (res.statusCode < 200 || res.statusCode >= 300) {
        throw StateError(
          _extractWorkerError(res, 'Could not update published book.'),
        );
      }

      final data = jsonDecode(res.body) as Map<String, dynamic>;
      final next = Map<String, dynamic>.from(targetBook);
      next['title'] = form.title;
      next['description'] = form.description;
      next['category'] = form.category;
      next['language'] = form.language;
      next['author'] = form.authorName;
      next['authorBio'] = form.authorBio;
      next['visibility'] = isPrivate ? 'private' : 'public';
      next['status'] = 'published';
      next['shareToken'] = isPrivate
          ? (data['shareToken'] ?? next['shareToken'] ?? '').toString()
          : '';
      next['readUrl'] = (data['readUrl'] ?? _bookShareLink(next)).toString();
      next['coverUrl'] =
          (data['coverUrl'] ?? next['coverUrl'] ?? '').toString();
      next['pageCount'] = data['pageCount'] is num
          ? (data['pageCount'] as num).toInt()
          : (next['pageCount'] ?? 0);
      next['chapterCount'] = data['chapterCount'] is num
          ? (data['chapterCount'] as num).toInt()
          : _chaptersForWorker(targetBook).length;
      if ((next['publishedAt'] ?? '').toString().isEmpty) {
        next['publishedAt'] = DateTime.now().toUtc().toIso8601String();
      }
      return next;
    }

    // First-time publish to Cloudflare Worker (R2 + D1)
    final postUri = Uri.parse('$_workerApiBaseUrl/api/publish/books');
    final res = await http
        .post(
          postUri,
          headers: const <String, String>{'Content-Type': 'application/json'},
          body: jsonEncode(<String, dynamic>{
            'title': form.title,
            'subtitle': subtitle,
            'description': form.description,
            'endNote': endNote.isEmpty ? 'THE END' : endNote,
            'category': form.category,
            'language': form.language,
            'visibility': isPrivate ? 'private' : 'public',
            'paperTheme': paperTheme,
            'coverDataUrl': coverDataUrl,
            'author': <String, dynamic>{
              'displayName': form.authorName,
              'bio': form.authorBio,
            },
            'content': workerContent,
          }),
        )
        .timeout(const Duration(seconds: 45));

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw StateError(
        _extractWorkerError(res, 'Could not publish book to Cloudflare.'),
      );
    }

    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final newCfBookId = (data['bookId'] ?? '').toString();
    final newShareToken =
        isPrivate ? (data['shareToken'] ?? '').toString() : '';

    final next = Map<String, dynamic>.from(targetBook);
    next['title'] = form.title;
    next['description'] = form.description;
    next['category'] = form.category;
    next['language'] = form.language;
    next['author'] = form.authorName;
    next['authorBio'] = form.authorBio;
    next['visibility'] = isPrivate ? 'private' : 'public';
    next['status'] = 'published';
    next['cfBookId'] = newCfBookId;
    next['cfManagementToken'] = (data['managementToken'] ?? '').toString();
    next['cfRecoveryCode'] = (data['recoveryCode'] ?? '').toString();
    next['shareToken'] = newShareToken;
    next['readUrl'] = (data['readUrl'] ??
            (isPrivate && newShareToken.isNotEmpty
                ? _privateShareUrl(newShareToken)
                : _publicBookUrl(newCfBookId)))
        .toString();
    next['coverUrl'] = (data['coverUrl'] ?? '').toString();
    next['pageCount'] = data['pageCount'] is num
        ? (data['pageCount'] as num).toInt()
        : (next['pageCount'] ?? 0);
    next['chapterCount'] = data['chapterCount'] is num
        ? (data['chapterCount'] as num).toInt()
        : _chaptersForWorker(targetBook).length;
    next['publishedAt'] = DateTime.now().toUtc().toIso8601String();
    return next;
  }

  Future<bool> _patchCloudflareManage(
    Map<String, dynamic> book,
    Map<String, dynamic> patch, {
    bool showError = true,
  }) async {
    final cfBookId = (book['cfBookId'] ?? '').toString().trim();
    final cfMgmtToken = (book['cfManagementToken'] ?? '').toString().trim();
    if (cfBookId.isEmpty || cfMgmtToken.isEmpty) {
      return true;
    }

    try {
      final uri = Uri.parse(
        '$_workerApiBaseUrl/api/publish/manage/books/${Uri.encodeComponent(cfBookId)}',
      );
      final res = await http
          .patch(
            uri,
            headers: <String, String>{
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $cfMgmtToken',
            },
            body: jsonEncode(patch),
          )
          .timeout(const Duration(seconds: 20));

      if (res.statusCode < 200 || res.statusCode >= 300) {
        if (showError) {
          _message(_extractWorkerError(res, 'Could not sync change online.'));
        }
        return false;
      }

      final data = jsonDecode(res.body);
      if (data is Map) {
        if (data.containsKey('readUrl')) {
          book['readUrl'] = (data['readUrl'] ?? '').toString();
        }
        if (data.containsKey('shareToken')) {
          book['shareToken'] = (data['shareToken'] ?? '').toString();
        } else if (patch['visibility'] == 'public') {
          book['shareToken'] = '';
        }
        if (data['coverUrl'] != null) {
          book['coverUrl'] = data['coverUrl'].toString();
        }
      }
      return true;
    } catch (_) {
      if (showError) {
        _message('Could not reach Cloudflare storage right now.');
      }
      return false;
    }
  }

  Future<bool> _deleteFromCloudflare(Map<String, dynamic> book) async {
    final cfBookId = (book['cfBookId'] ?? '').toString().trim();
    final cfMgmtToken = (book['cfManagementToken'] ?? '').toString().trim();
    if (cfBookId.isEmpty || cfMgmtToken.isEmpty) return true;

    try {
      final uri = Uri.parse(
        '$_workerApiBaseUrl/api/publish/manage/books/${Uri.encodeComponent(cfBookId)}',
      );
      final res = await http.delete(
        uri,
        headers: <String, String>{'Authorization': 'Bearer $cfMgmtToken'},
      ).timeout(const Duration(seconds: 20));
      return res.statusCode == 200 || res.statusCode == 404;
    } catch (_) {
      _message('Could not remove published files from Cloudflare right now.');
      return false;
    }
  }

  Future<void> _createBook() async {
    final supabase = _supabase;
    final user = _currentUser;
    if (supabase == null || user == null) {
      _message('Sign in first to create a book.');
      return;
    }

    final result = await showDialog<_NewBookDraft>(
      context: context,
      builder: (_) => _NewBookDialog(defaultAuthor: _defaultAuthorName),
    );
    if (result == null || !mounted) return;

    final initialChapters = <Map<String, dynamic>>[
      <String, dynamic>{
        'id': 'ch_1',
        'title': 'Chapter I',
        'body': '',
        'images': <dynamic>[],
      },
    ];

    setState(() => _saving = true);
    try {
      final inserted = await supabase
          .from(_novelDeskTable)
          .insert(<String, dynamic>{
            'user_id': user.id,
            'title': result.title,
            'subtitle': result.subtitle,
            'author_name': result.author,
            'end_note': 'THE END',
            'paper_theme': _PaperTheme.ivory.id,
            'status': 'draft',
            'visibility': 'public',
            'pricing_mode': 'free',
            'price_cents': 0,
            'currency': 'INR',
            'chapter_count': 1,
            'chapters_json': initialChapters,
          })
          .select()
          .single();

      final book = _normaliseBook(Map<String, dynamic>.from(inserted));
      if (!mounted) return;
      setState(() => _books.insert(0, book));
      await _openBook(book);
    } catch (_) {
      _message('Could not create novel in Supabase.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _openBook(Map<String, dynamic> book) async {
    _saveTimer?.cancel();
    if (_book != null) {
      _syncControllersToBook();
      await _saveBook(_book!);
    }
    if (!mounted) return;

    final idx = _books.indexWhere((b) => b['id'] == book['id']);
    if (idx < 0) return;

    final selected = _books[idx];
    final chapters = _normaliseChapters(selected['chapters']);
    selected['chapters'] = chapters;

    if (_landscapePreview) {
      await _restorePortraitAndSystemUi();
    }
    if (!mounted) return;

    setState(() {
      _book = selected;
      _paperTheme = _PaperTheme.fromRaw(selected['paperTheme']);
      _chapterIndex = 0;
      _flipPageIndex = 0;
      _flipPreview = false;
      _landscapePreview = false;
      _bold = false;
      _italic = false;
      _titleController.text = (selected['title'] ?? '').toString();
      _subtitleController.text = (selected['subtitle'] ?? '').toString();
      _authorController.text = (selected['author'] ?? '').toString();
      _endNoteController.text = (selected['endNote'] ?? 'THE END').toString();
      _chapterTitleController.text =
          (chapters.first['title'] ?? 'Chapter I').toString();
      _bodyController.text = (chapters.first['body'] ?? '').toString();
    });
  }

  Future<void> _backToLibrary() async {
    _saveTimer?.cancel();
    if (_landscapePreview) {
      await _restorePortraitAndSystemUi();
    }
    if (_book != null) {
      _syncControllersToBook();
      await _saveBook(_book!);
    }
    if (!mounted) return;
    setState(() {
      _book = null;
      _flipPreview = false;
      _landscapePreview = false;
      _flipPageIndex = 0;
    });
    unawaited(_refreshAllAnalytics(_books));
  }

  Future<void> _selectChapter(int index) async {
    _saveTimer?.cancel();
    _syncControllersToBook();
    final chapters = _chapters;
    if (index < 0 || index >= chapters.length) return;
    setState(() {
      _chapterIndex = index;
      _flipPageIndex = 0;
      _flipPreview = false;
      _chapterTitleController.text =
          (chapters[index]['title'] ?? '').toString();
      _bodyController.text = (chapters[index]['body'] ?? '').toString();
    });
    if (_book != null) await _saveBook(_book!);
  }

  Future<void> _addChapter() async {
    if (_book == null) return;
    _saveTimer?.cancel();
    _syncControllersToBook();
    final chapters = _chapters;
    chapters.add(<String, dynamic>{
      'id': 'ch_${DateTime.now().microsecondsSinceEpoch}',
      'title': 'Chapter ${chapters.length + 1}',
      'body': '',
      'images': <dynamic>[],
    });
    _book!['chapters'] = chapters;
    setState(() {
      _chapterIndex = chapters.length - 1;
      _chapterTitleController.text = chapters.last['title'].toString();
      _bodyController.clear();
      _flipPreview = false;
    });
    await _saveBook(_book!);
  }

  Future<void> _deleteChapter() async {
    final chapters = _chapters;
    if (_book == null || chapters.length <= 1) {
      _message('A book needs at least one chapter.');
      return;
    }
    final confirmed = await _confirm(
      'Delete chapter?',
      'Remove this chapter and its images.',
    );
    if (!confirmed || !mounted) return;
    _saveTimer?.cancel();
    chapters.removeAt(_chapterIndex);
    _book!['chapters'] = chapters;
    _chapterIndex = (_chapterIndex - 1).clamp(0, chapters.length - 1).toInt();
    setState(() {
      _chapterTitleController.text =
          (chapters[_chapterIndex]['title'] ?? '').toString();
      _bodyController.text = (chapters[_chapterIndex]['body'] ?? '').toString();
      _flipPreview = false;
    });
    await _saveBook(_book!);
  }

  Future<bool> _confirm(String title, String body) async {
    final res = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: _authorSurface,
        title: Text(title),
        content: Text(body),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Continue'),
          ),
        ],
      ),
    );
    return res ?? false;
  }

  Future<void> _deleteBook(Map<String, dynamic> book) async {
    final supabase = _supabase;
    final user = _currentUser;
    if (supabase == null || user == null) return;

    final confirmed = await _confirm(
      'Delete book?',
      'This removes this book from your Novel Desk and deletes any published files on Cloudflare.',
    );
    if (!confirmed || !mounted) return;

    final bookId = (book['id'] ?? '').toString();
    final cfBookId = (book['cfBookId'] ?? '').toString();

    setState(() => _saving = true);
    try {
      final cfDeleted = await _deleteFromCloudflare(book);
      if (!cfDeleted) return;

      await supabase
          .from(_novelDeskTable)
          .delete()
          .eq('id', bookId)
          .eq('user_id', user.id);

      if (!mounted) return;
      setState(() {
        _books.removeWhere((b) => b['id'] == bookId);
        if (cfBookId.isNotEmpty) _analyticsByBookId.remove(cfBookId);
        if (_book?['id'] == bookId) {
          _book = null;
          _flipPreview = false;
        }
      });
      _message('Book deleted.');
    } catch (_) {
      _message('Could not delete book from Supabase.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  bool _isSupportedImage(Uint8List bytes) {
    if (bytes.length >= 3 &&
        bytes[0] == 0xFF &&
        bytes[1] == 0xD8 &&
        bytes[2] == 0xFF) {
      return true;
    }
    if (bytes.length >= 8 &&
        bytes[0] == 0x89 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x4E &&
        bytes[3] == 0x47 &&
        bytes[4] == 0x0D &&
        bytes[5] == 0x0A &&
        bytes[6] == 0x1A &&
        bytes[7] == 0x0A) {
      return true;
    }
    if (bytes.length >= 12 &&
        bytes[0] == 0x52 &&
        bytes[1] == 0x49 &&
        bytes[2] == 0x46 &&
        bytes[3] == 0x46 &&
        bytes[8] == 0x57 &&
        bytes[9] == 0x45 &&
        bytes[10] == 0x42 &&
        bytes[11] == 0x50) {
      return true;
    }
    return false;
  }

  Future<void> _pickCoverImage() async {
    if (_book == null) return;
    try {
      final file = await FilePicker.pickFile(type: FileType.image);
      if (file == null) return;
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty || !mounted) return;
      if (!_isSupportedImage(bytes)) {
        _message('Please choose a valid JPEG, PNG, or WebP image.');
        return;
      }
      if (bytes.length > _maxImageBytes) {
        _message('Cover image exceeds the 5 MB limit.');
        return;
      }
      _book!['coverImage'] = base64Encode(bytes);
      setState(() {});
      _syncControllersToBook();
      await _saveBook(_book!, showMessage: true);
    } catch (_) {
      _message('Could not set cover image.');
    }
  }

  Future<void> _insertImage() async {
    if (_book == null) return;
    final chapters = _chapters;
    if (_chapterIndex < 0 || _chapterIndex >= chapters.length) return;
    try {
      final file = await FilePicker.pickFile(type: FileType.image);
      if (file == null) return;
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty || !mounted) return;
      if (!_isSupportedImage(bytes)) {
        _message('Please choose a valid JPEG, PNG, or WebP image.');
        return;
      }
      if (bytes.length > _maxImageBytes) {
        _message('Image exceeds the 5 MB limit.');
        return;
      }
      final images = List<dynamic>.from(
        chapters[_chapterIndex]['images'] as List<dynamic>? ?? <dynamic>[],
      );
      images.add(<String, dynamic>{
        'name': file.name,
        'data': base64Encode(bytes),
      });
      chapters[_chapterIndex]['images'] = images;
      _book!['chapters'] = chapters;
      setState(() {});
      _syncControllersToBook();
      await _saveBook(_book!, showMessage: true);
    } catch (_) {
      _message('Unable to insert image.');
    }
  }

  Future<void> _removeImage(int index) async {
    final chapters = _chapters;
    if (_chapterIndex < 0 || _chapterIndex >= chapters.length) return;
    final images = List<dynamic>.from(
      chapters[_chapterIndex]['images'] as List<dynamic>? ?? <dynamic>[],
    );
    if (index < 0 || index >= images.length) return;
    images.removeAt(index);
    chapters[_chapterIndex]['images'] = images;
    _book!['chapters'] = chapters;
    setState(() {});
    await _saveBook(_book!);
  }

  Uint8List? _decodeImage(dynamic image) {
    try {
      if (image is Map && image['data'] != null) {
        return base64Decode(image['data'].toString());
      }
      if (image is String && image.isNotEmpty) {
        final cleaned =
            image.contains(',') ? image.substring(image.indexOf(',') + 1) : image;
        return base64Decode(cleaned);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  List<String> _makePages(String text) {
    const maxChars = 1550;
    final cleaned = text.trim();
    if (cleaned.isEmpty) return <String>[''];
    final words = cleaned.split(RegExp(r'\s+'));
    final pages = <String>[];
    final buf = StringBuffer();
    for (final w in words) {
      if (buf.length + w.length + 1 > maxChars && buf.isNotEmpty) {
        pages.add(buf.toString().trim());
        buf.clear();
      }
      if (buf.isNotEmpty) buf.write(' ');
      buf.write(w);
    }
    if (buf.isNotEmpty) pages.add(buf.toString().trim());
    return pages.isEmpty ? <String>[''] : pages;
  }

  List<_FlipSheetData> _buildFlipBookSheets() {
    final title = _titleController.text.trim().isEmpty
        ? 'Untitled Novel'
        : _titleController.text.trim();
    final subtitle = _subtitleController.text.trim();
    final author = _authorController.text.trim();
    final endNote = _endNoteController.text.trim().isEmpty
        ? 'THE END'
        : _endNoteController.text.trim();
    final coverBytes = _decodeImage(_book?['coverImage']);

    final sheets = <_FlipSheetData>[
      _FlipSheetData.cover(
        title: title,
        subtitle: subtitle,
        author: author,
        image: coverBytes,
      ),
    ];

    int pageCounter = 1;
    for (final chapter in _chapters) {
      final chapterTitle = (chapter['title'] ?? 'Chapter').toString();
      final pages = _makePages((chapter['body'] ?? '').toString());
      for (var i = 0; i < pages.length; i++) {
        sheets.add(
          _FlipSheetData.chapter(
            chapterTitle: i == 0 ? chapterTitle : null,
            body: pages[i],
            pageNumber: pageCounter++,
          ),
        );
      }
      final images = List<dynamic>.from(
        chapter['images'] as List<dynamic>? ?? <dynamic>[],
      );
      for (final img in images) {
        final bytes = _decodeImage(img);
        if (bytes != null && bytes.isNotEmpty) {
          sheets.add(
            _FlipSheetData.illustration(
              caption: chapterTitle,
              image: bytes,
              pageNumber: pageCounter++,
            ),
          );
        }
      }
    }

    sheets.add(
      _FlipSheetData.end(
        title: title,
        author: author,
        endNote: endNote,
      ),
    );
    return sheets;
  }

  Widget _buildFlipSheetWidget(_FlipSheetData sheet) {
    final isCover = sheet.kind == _FlipKind.cover;
    final isEnd = sheet.kind == _FlipKind.end;
    final palette = _paperTheme.palette;
    final isCoffee = _paperTheme == _PaperTheme.coffee;
    final compactPad = _landscapePreview;

    const borderRadius = BorderRadius.only(
      topRight: Radius.circular(6),
      bottomRight: Radius.circular(6),
      topLeft: Radius.circular(2),
      bottomLeft: Radius.circular(2),
    );

    return Container(
      decoration: BoxDecoration(
        color: isCover ? palette.coverBg : palette.paper,
        gradient: isCover
            ? RadialGradient(
                center: const Alignment(0, -0.25),
                radius: 1.05,
                colors: <Color>[
                  Color.lerp(palette.coverBg, palette.coverAccent, 0.08)!,
                  palette.coverBg,
                ],
              )
            : LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: <Color>[
                  palette.paperHighlight,
                  palette.paper,
                  palette.paperEdge,
                ],
                stops: const <double>[0.0, 0.56, 1.0],
              ),
        border: Border.all(
          color: isCover
              ? palette.coverAccent.withValues(alpha: 0.72)
              : palette.border,
          width: 0.9,
        ),
        borderRadius: borderRadius,
      ),
      child: ClipRRect(
        borderRadius: borderRadius,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (!isCover && isCoffee)
              const IgnorePointer(
                child: CustomPaint(painter: _CoffeeVintagePaperPainter()),
              ),
            if (!isCover)
              IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      center: Alignment.center,
                      radius: 0.95,
                      colors: <Color>[
                        Colors.transparent,
                        palette.paperEdge.withValues(
                          alpha: isCoffee ? 0.42 : 0.16,
                        ),
                      ],
                      stops: const <double>[0.62, 1.0],
                    ),
                  ),
                ),
              ),
            Padding(
              padding: compactPad
                  ? const EdgeInsets.fromLTRB(26, 22, 26, 18)
                  : const EdgeInsets.fromLTRB(34, 38, 34, 28),
              child: _flipSheetBody(sheet, palette, compact: compactPad),
            ),
            if (!isCover && !isEnd)
              IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: <Color>[
                        palette.spineShadow,
                        Colors.transparent,
                        palette.edgeSheen,
                      ],
                      stops: const <double>[0, 0.08, 1],
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _flipSheetBody(
    _FlipSheetData sheet,
    _PaperPalette palette, {
    required bool compact,
  }) {
    switch (sheet.kind) {
      case _FlipKind.cover:
        return Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (sheet.image != null) ...[
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: Image.memory(sheet.image!, fit: BoxFit.contain),
                ),
              ),
              SizedBox(height: compact ? 10 : 18),
            ],
            Text(
              sheet.title,
              textAlign: TextAlign.center,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'Georgia',
                fontSize: compact ? 22 : 28,
                fontWeight: FontWeight.bold,
                color: palette.coverText,
              ),
            ),
            if (sheet.subtitle.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                sheet.subtitle,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontStyle: FontStyle.italic,
                  fontSize: compact ? 12.5 : 14,
                  color: palette.coverAccent,
                ),
              ),
            ],
            if (sheet.author.isNotEmpty) ...[
              SizedBox(height: compact ? 10 : 20),
              Text(
                sheet.author.toUpperCase(),
                style: TextStyle(
                  letterSpacing: 2.2,
                  fontSize: 11.5,
                  color: palette.coverMuted,
                ),
              ),
            ],
          ],
        );
      case _FlipKind.illustration:
        return Column(
          children: [
            Expanded(child: Image.memory(sheet.image!, fit: BoxFit.contain)),
            const SizedBox(height: 10),
            Text(
              sheet.caption,
              style: TextStyle(
                fontFamily: 'Georgia',
                fontStyle: FontStyle.italic,
                color: palette.ink,
                fontSize: 12,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              '${sheet.pageNumber ?? ''}',
              style: TextStyle(color: palette.muted, fontSize: 11),
            ),
          ],
        );
      case _FlipKind.end:
        return Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                sheet.body,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: compact ? 22 : 26,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 2.5,
                  color: palette.ink,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                sheet.title,
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontStyle: FontStyle.italic,
                  color: palette.muted,
                ),
              ),
            ],
          ),
        );
      case _FlipKind.chapter:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (sheet.chapterTitle != null) ...[
              Text(
                sheet.chapterTitle!,
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: compact ? 18 : 21,
                  fontWeight: FontWeight.bold,
                  color: palette.ink,
                ),
              ),
              SizedBox(height: compact ? 10 : 16),
            ],
            Expanded(
              child: SingleChildScrollView(
                child: Text(
                  sheet.body,
                  textAlign: TextAlign.justify,
                  style: TextStyle(
                    fontFamily: 'Georgia',
                    fontSize: compact ? 13 : 13.5,
                    height: compact ? 1.62 : 1.75,
                    color: palette.ink,
                  ),
                ),
              ),
            ),
            Center(
              child: Text(
                '${sheet.pageNumber ?? ''}',
                style: TextStyle(color: palette.muted, fontSize: 10.5),
              ),
            ),
          ],
        );
    }
  }

  Future<void> _enterLandscapeMode() async {
    await SystemChrome.setPreferredOrientations(const <DeviceOrientation>[
      DeviceOrientation.landscapeLeft,
      DeviceOrientation.landscapeRight,
    ]);
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  }

  Future<void> _restorePortraitAndSystemUi() async {
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    await SystemChrome.setPreferredOrientations(const <DeviceOrientation>[]);
  }

  Future<void> _toggleFlipPreview() async {
    if (_flipPreview) {
      if (_landscapePreview) {
        await _restorePortraitAndSystemUi();
      }
      if (!mounted) return;
      setState(() {
        _flipPreview = false;
        _landscapePreview = false;
      });
    } else {
      _saveTimer?.cancel();
      _syncControllersToBook();
      if (_book != null) unawaited(_saveBook(_book!));
      setState(() {
        _flipPageIndex = 0;
        _flipPreview = true;
      });
    }
  }

  Future<void> _toggleLandscapePreview() async {
    final next = !_landscapePreview;
    setState(() => _landscapePreview = next);
    if (next) {
      await _enterLandscapeMode();
    } else {
      await _restorePortraitAndSystemUi();
    }
  }

  void _onPageShifted(int index) {
    setState(() => _flipPageIndex = index);
    HapticFeedback.selectionClick();
    if (!_soundEnabled) return;
    if (widget.onPlayPageRustle != null) {
      widget.onPlayPageRustle!();
    } else {
      unawaited(_soundEngine.playShift());
    }
  }

  pw.Widget _buildPdfPaperBackground(_PaperPalette palette, bool isCoffee) {
    return pw.FullPage(
      ignoreMargins: true,
      child: pw.Stack(
        children: [
          pw.Positioned.fill(child: pw.Container(color: palette.pdfPaper)),
          if (isCoffee) ...[
            pw.Positioned(
              top: -55,
              right: -45,
              child: pw.Container(
                width: 210,
                height: 210,
                decoration: pw.BoxDecoration(
                  shape: pw.BoxShape.circle,
                  border: pw.Border.all(
                    color: const PdfColor(0.45, 0.28, 0.14, 0.13),
                    width: 10,
                  ),
                  color: const PdfColor(0.55, 0.36, 0.19, 0.05),
                ),
              ),
            ),
            pw.Positioned(
              bottom: -35,
              left: -30,
              child: pw.Container(
                width: 170,
                height: 170,
                decoration: const pw.BoxDecoration(
                  shape: pw.BoxShape.circle,
                  color: PdfColor(0.49, 0.31, 0.16, 0.06),
                ),
              ),
            ),
          ],
          pw.Positioned.fill(
            child: pw.Container(
              decoration: pw.BoxDecoration(
                border: pw.Border.all(
                  color: palette.pdfEdge,
                  width: isCoffee ? 8 : 1.5,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _safePdfFilename(String title) {
    final cleaned = title.replaceAll(RegExp(r'[\\/:*?"<>|]+'), '_').trim();
    return cleaned.isEmpty ? 'chithrika_book.pdf' : '$cleaned.pdf';
  }

  Future<void> _exportPdf() async {
    if (_book == null) return;
    _saveTimer?.cancel();
    _syncControllersToBook();
    await _saveBook(_book!);
    if (!mounted) return;

    try {
      final palette = _paperTheme.palette;
      final isCoffee = _paperTheme == _PaperTheme.coffee;
      final pageTheme = pw.PageTheme(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.fromLTRB(60, 58, 60, 52),
        buildBackground: (_) => _buildPdfPaperBackground(palette, isCoffee),
      );
      final coverTheme = pw.PageTheme(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(48),
        buildBackground: (_) => _buildPdfPaperBackground(palette, isCoffee),
      );
      final imageTheme = pw.PageTheme(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(42),
        buildBackground: (_) => _buildPdfPaperBackground(palette, isCoffee),
      );

      final doc = pw.Document();
      final title = _titleController.text.trim().isEmpty
          ? 'Untitled Novel'
          : _titleController.text.trim();
      final subtitle = _subtitleController.text.trim();
      final author = _authorController.text.trim();
      final endNote = _endNoteController.text.trim().isEmpty
          ? 'THE END'
          : _endNoteController.text.trim();
      final coverBytes = _decodeImage(_book?['coverImage']);

      doc.addPage(
        pw.Page(
          pageTheme: coverTheme,
          build: (_) => pw.Container(
            decoration: pw.BoxDecoration(
              border: pw.Border.all(color: palette.pdfAccent, width: 1.5),
            ),
            padding: const pw.EdgeInsets.all(36),
            child: pw.Column(
              mainAxisAlignment: pw.MainAxisAlignment.center,
              children: [
                if (coverBytes != null) ...[
                  pw.Expanded(
                    child: pw.Image(
                      pw.MemoryImage(coverBytes),
                      fit: pw.BoxFit.contain,
                    ),
                  ),
                  pw.SizedBox(height: 24),
                ],
                pw.Text(
                  title,
                  textAlign: pw.TextAlign.center,
                  style: pw.TextStyle(
                    fontSize: 30,
                    fontWeight: pw.FontWeight.bold,
                    color: palette.pdfInk,
                  ),
                ),
                if (subtitle.isNotEmpty) ...[
                  pw.SizedBox(height: 10),
                  pw.Text(
                    subtitle,
                    textAlign: pw.TextAlign.center,
                    style: pw.TextStyle(
                      fontSize: 13,
                      color: palette.pdfMuted,
                    ),
                  ),
                ],
                if (author.isNotEmpty) ...[
                  pw.SizedBox(height: 24),
                  pw.Text(
                    author,
                    style: pw.TextStyle(fontSize: 14, color: palette.pdfInk),
                  ),
                ],
              ],
            ),
          ),
        ),
      );

      int pageNum = 1;
      for (final chapter in _chapters) {
        final chapterTitle = (chapter['title'] ?? '').toString();
        final pages = _makePages((chapter['body'] ?? '').toString());
        for (var i = 0; i < pages.length; i++) {
          doc.addPage(
            pw.Page(
              pageTheme: pageTheme,
              build: (_) => pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  if (i == 0) ...[
                    pw.Text(
                      chapterTitle,
                      style: pw.TextStyle(
                        fontSize: 21,
                        fontWeight: pw.FontWeight.bold,
                        color: palette.pdfInk,
                      ),
                    ),
                    pw.SizedBox(height: 20),
                  ],
                  pw.Expanded(
                    child: pw.Text(
                      pages[i],
                      textAlign: pw.TextAlign.justify,
                      style: pw.TextStyle(
                        fontSize: 11.5,
                        lineSpacing: 5.5,
                        color: palette.pdfInk,
                      ),
                    ),
                  ),
                  pw.Align(
                    alignment: pw.Alignment.center,
                    child: pw.Text(
                      '${pageNum++}',
                      style: pw.TextStyle(
                        fontSize: 9,
                        color: palette.pdfMuted,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        }

        final images = List<dynamic>.from(
          chapter['images'] as List<dynamic>? ?? <dynamic>[],
        );
        for (final img in images) {
          final bytes = _decodeImage(img);
          if (bytes == null || bytes.isEmpty) continue;
          try {
            doc.addPage(
              pw.Page(
                pageTheme: imageTheme,
                build: (_) => pw.Column(
                  children: [
                    pw.Expanded(
                      child: pw.Center(
                        child: pw.Image(
                          pw.MemoryImage(bytes),
                          fit: pw.BoxFit.contain,
                        ),
                      ),
                    ),
                    pw.SizedBox(height: 12),
                    pw.Text(
                      chapterTitle,
                      style: pw.TextStyle(
                        fontSize: 10.5,
                        fontStyle: pw.FontStyle.italic,
                        color: palette.pdfMuted,
                      ),
                    ),
                    pw.SizedBox(height: 6),
                    pw.Text(
                      '${pageNum++}',
                      style: pw.TextStyle(
                        fontSize: 9,
                        color: palette.pdfMuted,
                      ),
                    ),
                  ],
                ),
              ),
            );
          } catch (_) {}
        }
      }

      doc.addPage(
        pw.Page(
          pageTheme: pageTheme,
          build: (_) => pw.Center(
            child: pw.Column(
              mainAxisAlignment: pw.MainAxisAlignment.center,
              children: [
                pw.Text(
                  endNote,
                  style: pw.TextStyle(
                    fontSize: 26,
                    fontWeight: pw.FontWeight.bold,
                    letterSpacing: 3,
                    color: palette.pdfInk,
                  ),
                ),
                pw.SizedBox(height: 12),
                pw.Text(
                  title,
                  style: pw.TextStyle(
                    fontSize: 13,
                    color: palette.pdfMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      );

      final pdfBytes = await doc.save();
      await Printing.sharePdf(
        bytes: pdfBytes,
        filename: _safePdfFilename(title),
      );
    } catch (_) {
      if (!mounted) return;
      _message('PDF export failed.');
    }
  }

  Future<void> _openExportSheet() async {
    if (_book == null) return;
    _saveTimer?.cancel();
    _syncControllersToBook();
    await _saveBook(_book!);
    if (!mounted) return;

    final mode = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: _authorSurface,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const ListTile(
              title: Text(
                'Export & Publish',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  color: _authorGold,
                ),
              ),
              subtitle: Text(
                'Download a PDF or publish live as Public or Private',
              ),
            ),
            ListTile(
              leading: const Icon(
                Icons.picture_as_pdf_outlined,
                color: _authorGold,
              ),
              title: const Text('PDF Download'),
              subtitle: Text(
                'Save or share a print-ready PDF (${_paperTheme.label})',
              ),
              onTap: () => Navigator.pop(ctx, 'pdf'),
            ),
            ListTile(
              leading: const Icon(
                Icons.public_outlined,
                color: _authorGold,
              ),
              title: Text(
                (_book?['cfBookId'] ?? '').toString().isNotEmpty
                    ? 'Update Published Flipbook'
                    : 'Publish Flipbook',
              ),
              subtitle: const Text(
                'Public (open to all, no key) or Private (shareable link)',
              ),
              onTap: () => Navigator.pop(ctx, 'publish'),
            ),
          ],
        ),
      ),
    );

    if (!mounted || mode == null) return;
    if (mode == 'pdf') {
      await _exportPdf();
    } else if (mode == 'publish') {
      await _openPublishDialog(_book!);
    }
  }

  Future<void> _openPublishDialog(Map<String, dynamic> targetBook) async {
    final bookId = (targetBook['id'] ?? '').toString();
    final updated = await showDialog<Map<String, dynamic>>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _PublishSimpleDialog(
        book: targetBook,
        onPublish: (form) => _publishOrUpdateCloudflare(targetBook, form),
      ),
    );

    if (!mounted || updated == null) return;
    setState(() {
      final idx = _books.indexWhere((b) => b['id'] == bookId);
      if (idx >= 0) _books[idx] = updated;
      if (_book?['id'] == bookId) {
        _book = updated;
        _titleController.text = (updated['title'] ?? '').toString();
        _authorController.text = (updated['author'] ?? '').toString();
      }
    });
    await _saveBook(updated);
    unawaited(_fetchAnalyticsForBook(updated));
    if (!mounted) return;

    final isPrivate = updated['visibility'] == 'private';
    final shareUrl = _bookShareLink(updated);

    await showDialog<void>(
      context: context,
      builder: (_) => _PublishedLinkDialog(
        title: (updated['title'] ?? 'Your book').toString(),
        isPrivate: isPrivate,
        link: shareUrl,
      ),
    );
  }

  Future<void> _copyText(String label, String text) async {
    await Clipboard.setData(ClipboardData(text: text));
    _message('$label copied.');
  }

  Future<void> _openManageSheet(Map<String, dynamic> target) async {
    final bookId = (target['id'] ?? '').toString();
    bool sheetBusy = false;
    unawaited(_fetchAnalyticsForBook(target));

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: _authorSurface,
      builder: (sheetCtx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final current = _books.firstWhere(
            (b) => b['id'] == bookId,
            orElse: () => target,
          );
          final status = (current['status'] ?? 'draft').toString();
          final isPublished = status == 'published';
          final isPrivate = current['visibility'] == 'private';
          final cfBookId = (current['cfBookId'] ?? '').toString().trim();
          final link = _bookShareLink(current);
          final analytics = cfBookId.isNotEmpty
              ? _analyticsByBookId[cfBookId]
              : null;

          Future<void> applyManagePatch({
            required Map<String, dynamic> cloudPatch,
            required Map<String, dynamic> localPatch,
            required String msg,
          }) async {
            if (sheetBusy) return;
            if (sheetCtx.mounted) setSheetState(() => sheetBusy = true);
            try {
              final next = Map<String, dynamic>.from(current)
                ..addAll(localPatch);
              if (cfBookId.isNotEmpty) {
                final ok = await _patchCloudflareManage(next, cloudPatch);
                if (!ok) return;
              }
              final saved = await _saveBook(next);
              if (saved) {
                _message(msg);
                unawaited(_fetchAnalyticsForBook(next));
              }
            } finally {
              if (sheetCtx.mounted) setSheetState(() => sheetBusy = false);
            }
          }

          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 22),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          (current['title'] ?? 'Untitled').toString(),
                          style: const TextStyle(
                            fontFamily: 'Georgia',
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            color: _authorGold,
                          ),
                        ),
                      ),
                      _statusBadge(status, isPrivate),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    cfBookId.isNotEmpty
                        ? 'Synced on Supabase · Files on Cloudflare · Free now'
                        : 'Draft saved on Supabase · Not published yet',
                    style: const TextStyle(fontSize: 11.5, color: _authorMuted),
                  ),
                  if (cfBookId.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: _authorBlack,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: _authorBorder),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: _analyticsStat(
                              'Viewers (IP)',
                              '${analytics?.uniqueViewers ?? 0}',
                            ),
                          ),
                          Expanded(
                            child: _analyticsStat(
                              'Opens',
                              '${analytics?.totalViews ?? 0}',
                            ),
                          ),
                          Expanded(
                            child: _analyticsStat(
                              'Pages Seen',
                              '${analytics?.uniquePagesSeen ?? 0}',
                            ),
                          ),
                          IconButton(
                            tooltip: 'Refresh analytics',
                            icon: const Icon(
                              Icons.refresh,
                              size: 18,
                              color: _authorGold,
                            ),
                            onPressed: () async {
                              await _fetchAnalyticsForBook(current);
                              if (sheetCtx.mounted) setSheetState(() {});
                            },
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 14),
                  if (isPublished && link.isNotEmpty) ...[
                    Container(
                      padding: const EdgeInsets.fromLTRB(12, 10, 6, 10),
                      decoration: BoxDecoration(
                        color: _authorBlack,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: _authorBorder),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  isPrivate
                                      ? 'Private shareable link'
                                      : 'Public link (no key needed)',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: _authorGold,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                SelectableText(
                                  link,
                                  style: const TextStyle(fontSize: 12),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            tooltip: 'Copy link',
                            icon: const Icon(
                              Icons.copy,
                              size: 18,
                              color: _authorGold,
                            ),
                            onPressed: () => _copyText(
                              isPrivate ? 'Private share link' : 'Public link',
                              link,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        onPressed: sheetBusy
                            ? null
                            : () {
                                Navigator.pop(sheetCtx);
                                unawaited(_openBook(current));
                              },
                        icon: const Icon(Icons.edit_outlined, size: 17),
                        label: const Text('Edit'),
                      ),
                      FilledButton.icon(
                        onPressed: sheetBusy
                            ? null
                            : () {
                                if (!isPublished) {
                                  Navigator.pop(sheetCtx);
                                  unawaited(_openPublishDialog(current));
                                } else {
                                  unawaited(
                                    applyManagePatch(
                                      cloudPatch: <String, dynamic>{
                                        'status': 'unpublished',
                                      },
                                      localPatch: <String, dynamic>{
                                        'status': 'unpublished',
                                      },
                                      msg: 'Book unpublished.',
                                    ),
                                  );
                                }
                              },
                        icon: Icon(
                          isPublished
                              ? Icons.visibility_off_outlined
                              : Icons.publish_outlined,
                          size: 17,
                        ),
                        label: Text(isPublished ? 'Unpublish' : 'Publish'),
                      ),
                      if (cfBookId.isNotEmpty)
                        OutlinedButton.icon(
                          onPressed: sheetBusy
                              ? null
                              : () {
                                  final nextPrivate = !isPrivate;
                                  unawaited(
                                    applyManagePatch(
                                      cloudPatch: <String, dynamic>{
                                        'visibility': nextPrivate
                                            ? 'private'
                                            : 'public',
                                      },
                                      localPatch: <String, dynamic>{
                                        'visibility': nextPrivate
                                            ? 'private'
                                            : 'public',
                                      },
                                      msg: nextPrivate
                                          ? 'Switched to private share link.'
                                          : 'Switched to public (open to all).',
                                    ),
                                  );
                                },
                          icon: Icon(
                            isPrivate
                                ? Icons.public_outlined
                                : Icons.link_outlined,
                            size: 17,
                          ),
                          label: Text(
                            isPrivate ? 'Make Public' : 'Make Private',
                          ),
                        ),
                      if (cfBookId.isNotEmpty && isPrivate)
                        OutlinedButton.icon(
                          onPressed: sheetBusy
                              ? null
                              : () async {
                                  final ok = await _confirm(
                                    'Regenerate share link?',
                                    'The previous private link will stop working immediately.',
                                  );
                                  if (!ok) return;
                                  await applyManagePatch(
                                    cloudPatch: <String, dynamic>{
                                      'visibility': 'private',
                                      'regenerateShareToken': true,
                                    },
                                    localPatch: <String, dynamic>{
                                      'visibility': 'private',
                                    },
                                    msg: 'New private share link ready.',
                                  );
                                },
                          icon: const Icon(Icons.refresh, size: 17),
                          label: const Text('New Private Link'),
                        ),
                      TextButton.icon(
                        onPressed: sheetBusy
                            ? null
                            : () {
                                Navigator.pop(sheetCtx);
                                unawaited(_deleteBook(current));
                              },
                        icon: const Icon(
                          Icons.delete_outline,
                          color: Colors.redAccent,
                          size: 18,
                        ),
                        label: const Text(
                          'Delete',
                          style: TextStyle(color: Colors.redAccent),
                        ),
                      ),
                    ],
                  ),
                  if (sheetBusy) ...[
                    const SizedBox(height: 12),
                    const LinearProgressIndicator(
                      color: _authorGold,
                      backgroundColor: _authorBorder,
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _analyticsStat(String label, String value) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: _authorGold,
          ),
        ),
        Text(
          label,
          style: const TextStyle(fontSize: 10.5, color: _authorMuted),
        ),
      ],
    );
  }

  Widget _statusBadge(String status, bool isPrivate) {
    final bool isPublished = status == 'published';
    final String label = !isPublished
        ? (status == 'unpublished' ? 'Unpublished' : 'Draft')
        : (isPrivate ? 'Private Link' : 'Public');
    final Color color = !isPublished
        ? _authorMuted
        : (isPrivate ? const Color(0xFFE5B567) : const Color(0xFF7BC88F));

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.55)),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: color,
        ),
      ),
    );
  }

  Widget _buildSignedOutNotice() {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 460),
        child: Container(
          margin: const EdgeInsets.all(24),
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            color: _authorSurface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: _authorBorder),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.auto_stories_outlined,
                size: 48,
                color: _authorGold,
              ),
              const SizedBox(height: 14),
              const Text(
                'Sign in required',
                style: TextStyle(
                  fontFamily: 'Georgia',
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Sign in with your Chithrika account first to open your cloud-synced Novel Desk.',
                textAlign: TextAlign.center,
                style: TextStyle(color: _authorMuted, height: 1.45),
              ),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Go Back'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLibrary() {
    final visibleBooks = _filteredBooks;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1050),
        child: RefreshIndicator(
          color: _authorGold,
          onRefresh: _loadBooks,
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Novel Desk',
                          style: TextStyle(
                            fontFamily: 'Georgia',
                            fontSize: 28,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        SizedBox(height: 4),
                        Text(
                          'Write, preview in landscape, export PDF, or manage Public & Private books',
                          style: TextStyle(color: _authorMuted, fontSize: 13),
                        ),
                      ],
                    ),
                  ),
                  FilledButton.icon(
                    onPressed: _createBook,
                    icon: const Icon(Icons.add),
                    label: const Text('New novel'),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ChoiceChip(
                    label: Text('All (${_books.length})'),
                    selected: _filter == _LibraryFilter.all,
                    onSelected: (_) =>
                        setState(() => _filter = _LibraryFilter.all),
                  ),
                  ChoiceChip(
                    label: const Text('Drafts'),
                    selected: _filter == _LibraryFilter.drafts,
                    onSelected: (_) =>
                        setState(() => _filter = _LibraryFilter.drafts),
                  ),
                  ChoiceChip(
                    label: const Text('Public'),
                    selected: _filter == _LibraryFilter.publicBooks,
                    onSelected: (_) =>
                        setState(() => _filter = _LibraryFilter.publicBooks),
                  ),
                  ChoiceChip(
                    label: const Text('Private'),
                    selected: _filter == _LibraryFilter.privateBooks,
                    onSelected: (_) =>
                        setState(() => _filter = _LibraryFilter.privateBooks),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              if (visibleBooks.isEmpty)
                Container(
                  padding: const EdgeInsets.all(36),
                  decoration: BoxDecoration(
                    color: _authorSurface,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: _authorBorder),
                  ),
                  child: const Column(
                    children: [
                      Icon(
                        Icons.auto_stories_outlined,
                        size: 52,
                        color: _authorGold,
                      ),
                      SizedBox(height: 14),
                      Text(
                        'No books in this view yet',
                        style: TextStyle(fontFamily: 'Georgia', fontSize: 18),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Create a novel to start writing with a cover and end page.',
                        style: TextStyle(color: _authorMuted),
                      ),
                    ],
                  ),
                ),
              ...visibleBooks.map((book) {
                final chapters = _normaliseChapters(book['chapters']);
                final theme = _PaperTheme.fromRaw(book['paperTheme']);
                final status = (book['status'] ?? 'draft').toString();
                final isPrivate = book['visibility'] == 'private';
                final coverBytes = _decodeImage(book['coverImage']);
                final cfBookId = (book['cfBookId'] ?? '').toString();
                final analytics = cfBookId.isNotEmpty
                    ? _analyticsByBookId[cfBookId]
                    : null;
                final subtitleParts = <String>[
                  '${chapters.length} chapters',
                  theme.label,
                  if (analytics != null)
                    '${analytics.uniqueViewers} viewers · ${analytics.uniquePagesSeen}p seen'
                  else if (cfBookId.isNotEmpty)
                    'Cloudflare live'
                  else
                    'Cloud draft',
                ];

                return Card(
                  color: _authorSurface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: const BorderSide(color: _authorBorder),
                  ),
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    leading: coverBytes != null
                        ? ClipRRect(
                            borderRadius: BorderRadius.circular(6),
                            child: Image.memory(
                              coverBytes,
                              width: 42,
                              height: 54,
                              fit: BoxFit.cover,
                            ),
                          )
                        : const CircleAvatar(
                            backgroundColor: Color(0xFF2E261A),
                            child: Icon(Icons.menu_book, color: _authorGold),
                          ),
                    title: Row(
                      children: [
                        Expanded(
                          child: Text(
                            (book['title'] ?? 'Untitled').toString(),
                            style: const TextStyle(
                              fontFamily: 'Georgia',
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        _statusBadge(status, isPrivate),
                      ],
                    ),
                    subtitle: Text(subtitleParts.join(' · ')),
                    onTap: () => _openBook(book),
                    trailing: IconButton(
                      tooltip: 'Manage book',
                      icon: const Icon(Icons.tune, color: _authorGold),
                      onPressed: () => _openManageSheet(book),
                    ),
                  ),
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildFlipPreviewView() {
    final title = _titleController.text.trim().isEmpty
        ? 'Untitled Novel'
        : _titleController.text.trim();
    final sheets = _buildFlipBookSheets();

    return Container(
      color: _authorBlack,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: const BoxDecoration(
              color: _authorSurface,
              border: Border(bottom: BorderSide(color: _authorBorder)),
            ),
            child: Row(
              children: [
                IconButton(
                  tooltip: 'Back to Editor',
                  onPressed: _toggleFlipPreview,
                  icon: const Icon(Icons.close),
                ),
                Expanded(
                  child: Text(
                    '$title  ·  ${_flipPageIndex + 1} / ${sheets.length}',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontFamily: 'Georgia',
                      fontSize: 13.5,
                      color: _authorGold,
                    ),
                  ),
                ),
                IconButton(
                  tooltip: _soundEnabled
                      ? 'Mute page-shift sounds'
                      : 'Enable page-shift sounds',
                  onPressed: () =>
                      setState(() => _soundEnabled = !_soundEnabled),
                  icon: Icon(
                    _soundEnabled
                        ? Icons.volume_up_outlined
                        : Icons.volume_off_outlined,
                    color: _soundEnabled ? _authorGold : _authorMuted,
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: _toggleLandscapePreview,
                  icon: Icon(
                    _landscapePreview
                        ? Icons.stay_current_portrait
                        : Icons.stay_current_landscape,
                    size: 18,
                  ),
                  label: Text(_landscapePreview ? 'Portrait' : 'Landscape'),
                ),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: EdgeInsets.all(_landscapePreview ? 8 : 14),
              child: MagazineFlipBook(
                pages: sheets.map(_buildFlipSheetWidget).toList(),
                initialPage: _flipPageIndex,
                paperBackColor: _paperTheme.palette.paper,
                soundEnabled: _soundEnabled,
                onPageChanged: _onPageShifted,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEditor() {
    if (_flipPreview) return _buildFlipPreviewView();

    final chapters = _chapters;
    final images = List<dynamic>.from(
      _currentChapter?['images'] as List<dynamic>? ?? <dynamic>[],
    );
    return Column(
      children: [
        _editorToolbar(),
        Expanded(
          child: Row(
            children: [
              if (_desktop) _chapterSidebar(chapters),
              Expanded(child: _writingArea(images)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _themeSelector() {
    final activePalette = _paperTheme.palette;
    return PopupMenuButton<_PaperTheme>(
      tooltip: 'Paper theme',
      color: _authorSurface,
      onSelected: (theme) => unawaited(_setPaperTheme(theme)),
      itemBuilder: (_) => _PaperTheme.values.map((theme) {
        final palette = theme.palette;
        final selected = theme == _paperTheme;
        return PopupMenuItem<_PaperTheme>(
          value: theme,
          child: Row(
            children: [
              Container(
                width: 18,
                height: 18,
                decoration: BoxDecoration(
                  color: palette.paper,
                  borderRadius: BorderRadius.circular(4),
                  border: Border.all(
                    color: selected ? _authorGold : palette.border,
                    width: selected ? 1.8 : 1,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(child: Text(theme.label)),
              if (selected)
                const Icon(Icons.check, size: 16, color: _authorGold),
            ],
          ),
        );
      }).toList(),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: _authorBorder),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 14,
              height: 14,
              decoration: BoxDecoration(
                color: activePalette.paper,
                borderRadius: BorderRadius.circular(3),
                border: Border.all(color: activePalette.border),
              ),
            ),
            const SizedBox(width: 6),
            Text(_paperTheme.label, style: const TextStyle(fontSize: 12)),
            const SizedBox(width: 2),
            const Icon(Icons.arrow_drop_down, size: 18),
          ],
        ),
      ),
    );
  }

  Widget _editorToolbar() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: const BoxDecoration(
        color: _authorSurface,
        border: Border(bottom: BorderSide(color: _authorBorder)),
      ),
      child: Wrap(
        spacing: 6,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          IconButton(
            tooltip: 'Library',
            onPressed: _backToLibrary,
            icon: const Icon(Icons.arrow_back),
          ),
          SizedBox(
            width: 180,
            child: TextField(
              controller: _titleController,
              onChanged: (_) => _scheduleSave(),
              style: const TextStyle(
                fontFamily: 'Georgia',
                fontWeight: FontWeight.bold,
              ),
              decoration: const InputDecoration(
                hintText: 'Novel title',
                isDense: true,
                border: InputBorder.none,
              ),
            ),
          ),
          IconButton(
            tooltip: 'Bold',
            onPressed: () => setState(() => _bold = !_bold),
            color: _bold ? _authorGold : null,
            icon: const Icon(Icons.format_bold),
          ),
          IconButton(
            tooltip: 'Italic',
            onPressed: () => setState(() => _italic = !_italic),
            color: _italic ? _authorGold : null,
            icon: const Icon(Icons.format_italic),
          ),
          IconButton(
            tooltip: 'Cover art',
            onPressed: _pickCoverImage,
            icon: const Icon(Icons.book_outlined),
          ),
          IconButton(
            tooltip: 'Insert chapter image',
            onPressed: _insertImage,
            icon: const Icon(Icons.image_outlined),
          ),
          _themeSelector(),
          OutlinedButton.icon(
            onPressed: _toggleFlipPreview,
            icon: const Icon(Icons.auto_stories_outlined),
            label: const Text('Flip Preview'),
          ),
          IconButton(
            tooltip: 'Manage book & links',
            onPressed: () {
              if (_book != null) unawaited(_openManageSheet(_book!));
            },
            icon: const Icon(Icons.tune, color: _authorGold),
          ),
          FilledButton.icon(
            onPressed: _openExportSheet,
            icon: const Icon(Icons.ios_share),
            label: const Text('Export'),
          ),
          if (_saving)
            const SizedBox(
              width: 15,
              height: 15,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: _authorGold,
              ),
            )
          else
            Text(
              _syncError ? 'Sync issue' : 'Saved',
              style: TextStyle(
                color: _syncError ? Colors.orangeAccent : _authorMuted,
                fontSize: 11,
              ),
            ),
        ],
      ),
    );
  }

  Widget _chapterSidebar(List<Map<String, dynamic>> chapters) {
    return Container(
      width: 235,
      decoration: const BoxDecoration(
        color: _authorSurface,
        border: Border(right: BorderSide(color: _authorBorder)),
      ),
      child: Column(
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(16, 16, 16, 8),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'MANUSCRIPT',
                style: TextStyle(
                  color: _authorGold,
                  letterSpacing: 1.6,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
          Expanded(
            child: ListView.builder(
              itemCount: chapters.length,
              itemBuilder: (_, idx) => ListTile(
                selected: idx == _chapterIndex,
                selectedTileColor: const Color(0xFF2E261A),
                leading: Text(
                  '${idx + 1}',
                  style: const TextStyle(color: _authorGold),
                ),
                title: Text(
                  (chapters[idx]['title'] ?? '').toString(),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontFamily: 'Georgia', fontSize: 13.5),
                ),
                onTap: () => _selectChapter(idx),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: OutlinedButton.icon(
              onPressed: _addChapter,
              icon: const Icon(Icons.add),
              label: const Text('Add chapter'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _writingArea(List<dynamic> images) {
    final chapters = _chapters;
    final coverBytes = _decodeImage(_book?['coverImage']);

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 880),
        child: ListView(
          padding: EdgeInsets.symmetric(
            horizontal: _desktop ? 48 : 16,
            vertical: 22,
          ),
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: _authorSurface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: _authorBorder),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.auto_stories,
                        color: _authorGold,
                        size: 18,
                      ),
                      const SizedBox(width: 8),
                      const Expanded(
                        child: Text(
                          'Cover Page (1) & End Page',
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            color: _authorGold,
                          ),
                        ),
                      ),
                      TextButton.icon(
                        onPressed: _pickCoverImage,
                        icon: const Icon(Icons.upload, size: 16),
                        label: Text(
                          coverBytes == null ? 'Cover art' : 'Change art',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _subtitleController,
                          onChanged: (_) => _scheduleSave(),
                          decoration: const InputDecoration(
                            labelText: 'Cover subtitle',
                            isDense: true,
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _authorController,
                          onChanged: (_) => _scheduleSave(),
                          decoration: const InputDecoration(
                            labelText: 'Author name',
                            isDense: true,
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _endNoteController,
                    onChanged: (_) => _scheduleSave(),
                    decoration: const InputDecoration(
                      labelText: 'End page text',
                      isDense: true,
                      border: OutlineInputBorder(),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            if (!_desktop)
              Row(
                children: [
                  Expanded(
                    child: DropdownButton<int>(
                      value: chapters.isEmpty ? null : _chapterIndex,
                      isExpanded: true,
                      items: List.generate(
                        chapters.length,
                        (idx) => DropdownMenuItem(
                          value: idx,
                          child:
                              Text((chapters[idx]['title'] ?? '').toString()),
                        ),
                      ),
                      onChanged: (v) {
                        if (v != null) _selectChapter(v);
                      },
                    ),
                  ),
                  IconButton(
                    onPressed: _addChapter,
                    icon: const Icon(Icons.add, color: _authorGold),
                  ),
                  IconButton(
                    onPressed: _deleteChapter,
                    icon: const Icon(Icons.delete_outline),
                  ),
                ],
              ),
            TextField(
              controller: _chapterTitleController,
              onChanged: (_) => _scheduleSave(),
              style: const TextStyle(
                fontFamily: 'Georgia',
                fontSize: 26,
                fontWeight: FontWeight.w700,
              ),
              decoration: const InputDecoration(
                hintText: 'Chapter title',
                border: InputBorder.none,
              ),
            ),
            const Divider(color: _authorBorder),
            TextField(
              controller: _bodyController,
              onChanged: (_) => _scheduleSave(),
              minLines: 18,
              maxLines: null,
              keyboardType: TextInputType.multiline,
              textAlignVertical: TextAlignVertical.top,
              style: TextStyle(
                fontFamily: 'Georgia',
                fontSize: 16.5,
                height: 1.85,
                fontWeight: _bold ? FontWeight.bold : FontWeight.normal,
                fontStyle: _italic ? FontStyle.italic : FontWeight.normal,
                color: const Color(0xFFECE7DF),
              ),
              decoration: const InputDecoration(
                hintText: 'Write your novel here...',
                border: InputBorder.none,
              ),
            ),
            if (images.isNotEmpty) ...[
              const Divider(color: _authorBorder),
              const Text(
                'Chapter illustrations',
                style: TextStyle(
                  color: _authorGold,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: List.generate(images.length, (idx) {
                  final bytes = _decodeImage(images[idx]);
                  if (bytes == null) return const SizedBox.shrink();
                  return Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(9),
                        child: Image.memory(
                          bytes,
                          width: 150,
                          height: 120,
                          fit: BoxFit.cover,
                        ),
                      ),
                      Positioned(
                        right: 4,
                        top: 4,
                        child: IconButton(
                          onPressed: () => _removeImage(idx),
                          icon: const Icon(
                            Icons.close,
                            color: Colors.white,
                            size: 16,
                          ),
                          style: IconButton.styleFrom(
                            backgroundColor: Colors.black87,
                          ),
                        ),
                      ),
                    ],
                  );
                }),
              ),
            ],
            const SizedBox(height: 24),
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: _addChapter,
                  icon: const Icon(Icons.add),
                  label: const Text('Add chapter'),
                ),
                const Spacer(),
                IconButton(
                  onPressed: _deleteChapter,
                  icon: const Icon(
                    Icons.delete_outline,
                    color: Colors.redAccent,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final signedIn = _supabase != null && _currentUser != null;

    return Scaffold(
      backgroundColor: _authorBlack,
      appBar: _book == null
          ? AppBar(
              backgroundColor: _authorBlack,
              title: const Text('Chithrika Author'),
              leading: IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: () => Navigator.pop(context),
              ),
            )
          : null,
      body: SafeArea(
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: _authorGold),
              )
            : !signedIn
                ? _buildSignedOutNotice()
                : _book == null
                    ? _buildLibrary()
                    : _buildEditor(),
      ),
    );
  }
}

class _NewBookDraft {
  const _NewBookDraft({
    required this.title,
    required this.subtitle,
    required this.author,
  });

  final String title;
  final String subtitle;
  final String author;
}

class _NewBookDialog extends StatefulWidget {
  const _NewBookDialog({this.defaultAuthor = ''});

  final String defaultAuthor;

  @override
  State<_NewBookDialog> createState() => _NewBookDialogState();
}

class _NewBookDialogState extends State<_NewBookDialog> {
  final _title = TextEditingController();
  final _subtitle = TextEditingController();
  late final TextEditingController _author;

  @override
  void initState() {
    super.initState();
    _author = TextEditingController(text: widget.defaultAuthor);
  }

  @override
  void dispose() {
    _title.dispose();
    _subtitle.dispose();
    _author.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: _authorSurface,
      title: const Text('New Novel'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _title,
            autofocus: true,
            decoration: const InputDecoration(labelText: 'Cover title'),
          ),
          TextField(
            controller: _subtitle,
            decoration: const InputDecoration(labelText: 'Subtitle / tagline'),
          ),
          TextField(
            controller: _author,
            decoration: const InputDecoration(labelText: 'Author name'),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: () {
            final title = _title.text.trim();
            if (title.isEmpty) return;
            Navigator.pop(
              context,
              _NewBookDraft(
                title: title,
                subtitle: _subtitle.text.trim(),
                author: _author.text.trim(),
              ),
            );
          },
          child: const Text('Create'),
        ),
      ],
    );
  }
}

class _PublishFormValue {
  const _PublishFormValue({
    required this.title,
    required this.description,
    required this.category,
    required this.language,
    required this.visibility,
    required this.authorName,
    required this.authorBio,
  });

  final String title;
  final String description;
  final String category;
  final String language;
  final String visibility;
  final String authorName;
  final String authorBio;
}

class _PublishSimpleDialog extends StatefulWidget {
  const _PublishSimpleDialog({
    required this.book,
    required this.onPublish,
  });

  final Map<String, dynamic> book;
  final Future<Map<String, dynamic>> Function(_PublishFormValue form) onPublish;

  @override
  State<_PublishSimpleDialog> createState() => _PublishSimpleDialogState();
}

class _PublishSimpleDialogState extends State<_PublishSimpleDialog> {
  final _formKey = GlobalKey<FormState>();

  late final TextEditingController _titleCtrl;
  late final TextEditingController _descCtrl;
  late final TextEditingController _authorCtrl;
  late final TextEditingController _bioCtrl;

  late String _category;
  late String _language;
  late String _visibility;

  bool _submitting = false;
  String? _errorText;

  @override
  void initState() {
    super.initState();
    _titleCtrl =
        TextEditingController(text: (widget.book['title'] ?? '').toString());
    _descCtrl = TextEditingController(
      text: (widget.book['description'] ?? '').toString(),
    );
    _authorCtrl = TextEditingController(
      text: (widget.book['author'] ?? '').toString(),
    );
    _bioCtrl = TextEditingController(
      text: (widget.book['authorBio'] ?? '').toString(),
    );
    _category = _bookCategories.contains(widget.book['category'])
        ? widget.book['category'].toString()
        : 'Fiction';
    _language = _bookLanguages.contains(widget.book['language'])
        ? widget.book['language'].toString()
        : 'English';
    _visibility =
        widget.book['visibility'] == 'private' ? 'private' : 'public';
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _authorCtrl.dispose();
    _bioCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() {
      _submitting = true;
      _errorText = null;
    });
    try {
      final result = await widget.onPublish(
        _PublishFormValue(
          title: _titleCtrl.text.trim(),
          description: _descCtrl.text.trim(),
          category: _category,
          language: _language,
          visibility: _visibility,
          authorName: _authorCtrl.text.trim(),
          authorBio: _bioCtrl.text.trim(),
        ),
      );
      if (!mounted) return;
      Navigator.pop(context, result);
    } catch (err) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _errorText = err is StateError
            ? err.message
            : 'Publishing failed. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isPrivate = _visibility == 'private';

    return PopScope(
      canPop: !_submitting,
      child: AlertDialog(
        backgroundColor: _authorSurface,
        title: const Text(
          'Publish Book',
          style: TextStyle(fontFamily: 'Georgia', color: _authorGold),
        ),
        content: SizedBox(
          width: 480,
          child: SingleChildScrollView(
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Who can read this?',
                    style: TextStyle(fontSize: 12, color: _authorMuted),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        avatar: const Icon(Icons.public, size: 16),
                        label: const Text('Public (open to all)'),
                        selected: !isPrivate,
                        onSelected: _submitting
                            ? null
                            : (_) => setState(() => _visibility = 'public'),
                      ),
                      ChoiceChip(
                        avatar: const Icon(Icons.link, size: 16),
                        label: const Text('Private (share link)'),
                        selected: isPrivate,
                        onSelected: _submitting
                            ? null
                            : (_) => setState(() => _visibility = 'private'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    isPrivate
                        ? 'Uploads to Cloudflare with a private shareable link — anyone with that link can read smoothly with no key required.'
                        : 'Publishes live to Cloudflare with no key required for readers.',
                    style: const TextStyle(fontSize: 11.5, color: _authorMuted),
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _titleCtrl,
                    enabled: !_submitting,
                    decoration: const InputDecoration(
                      labelText: 'Title *',
                      border: OutlineInputBorder(),
                    ),
                    validator: (v) => (v ?? '').trim().length < 2
                        ? 'Enter a book title.'
                        : null,
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: _descCtrl,
                    enabled: !_submitting,
                    maxLines: 3,
                    maxLength: 500,
                    decoration: const InputDecoration(
                      labelText: 'Short description',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: _category,
                          isExpanded: true,
                          dropdownColor: _authorSurface,
                          decoration: const InputDecoration(
                            labelText: 'Category',
                            border: OutlineInputBorder(),
                          ),
                          items: _bookCategories
                              .map(
                                (c) => DropdownMenuItem(
                                  value: c,
                                  child: Text(
                                    c,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: _submitting
                              ? null
                              : (v) {
                                  if (v != null) setState(() => _category = v);
                                },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: _language,
                          isExpanded: true,
                          dropdownColor: _authorSurface,
                          decoration: const InputDecoration(
                            labelText: 'Language',
                            border: OutlineInputBorder(),
                          ),
                          items: _bookLanguages
                              .map(
                                (l) => DropdownMenuItem(
                                  value: l,
                                  child: Text(
                                    l,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: _submitting
                              ? null
                              : (v) {
                                  if (v != null) setState(() => _language = v);
                                },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: _authorCtrl,
                    enabled: !_submitting,
                    decoration: const InputDecoration(
                      labelText: 'Author name *',
                      border: OutlineInputBorder(),
                    ),
                    validator: (v) => (v ?? '').trim().length < 2
                        ? 'Enter your author name (at least 2 characters).'
                        : null,
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: _bioCtrl,
                    enabled: !_submitting,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Short author bio (optional)',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  if (_errorText != null) ...[
                    const SizedBox(height: 12),
                    Text(
                      _errorText!,
                      style: const TextStyle(
                        color: Colors.redAccent,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: _submitting ? null : () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton.icon(
            onPressed: _submitting ? null : _submit,
            icon: _submitting
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.publish_outlined, size: 18),
            label: Text(_submitting ? 'Publishing...' : 'Save & Publish'),
          ),
        ],
      ),
    );
  }
}

class _PublishedLinkDialog extends StatelessWidget {
  const _PublishedLinkDialog({
    required this.title,
    required this.isPrivate,
    required this.link,
  });

  final String title;
  final bool isPrivate;
  final String link;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: _authorSurface,
      title: Row(
        children: [
          Icon(
            isPrivate ? Icons.link : Icons.public,
            color: _authorGold,
          ),
          const SizedBox(width: 8),
          Text(
            isPrivate ? 'Private Link Ready' : 'Published Live',
            style: const TextStyle(fontFamily: 'Georgia', color: _authorGold),
          ),
        ],
      ),
      content: SizedBox(
        width: 440,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isPrivate
                  ? '"$title" is live as private. Share this link with anyone you want to read it — no key needed.'
                  : '"$title" is live and open to everyone with no key required.',
              style: const TextStyle(fontSize: 13.5, height: 1.4),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.fromLTRB(12, 10, 6, 10),
              decoration: BoxDecoration(
                color: _authorBlack,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: _authorBorder),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: SelectableText(
                      link,
                      style: const TextStyle(fontSize: 12.5),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Copy link',
                    icon: const Icon(Icons.copy, color: _authorGold, size: 18),
                    onPressed: () async {
                      await Clipboard.setData(ClipboardData(text: link));
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Link copied to clipboard.'),
                          behavior: SnackBarBehavior.floating,
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Done'),
        ),
      ],
    );
  }
}

/// Restrained antique vignette and subtle coffee-ring marks for the vintage paper theme.
class _CoffeeVintagePaperPainter extends CustomPainter {
  const _CoffeeVintagePaperPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final washPaint = Paint()
      ..shader = const RadialGradient(
        center: Alignment(0.78, -0.72),
        radius: 0.42,
        colors: <Color>[
          Color(0x286E4220),
          Color(0x108B5A2B),
          Color(0x008B5A2B),
        ],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, washPaint);

    final bottomWashPaint = Paint()
      ..shader = const RadialGradient(
        center: Alignment(-0.82, 0.85),
        radius: 0.48,
        colors: <Color>[
          Color(0x22683D1B),
          Color(0x0D7E4E24),
          Color(0x007E4E24),
        ],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, bottomWashPaint);

    final ringPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.6
      ..color = const Color(0x1A5E3719)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1.8);
    canvas.drawCircle(
      Offset(size.width * 0.84, size.height * 0.16),
      size.shortestSide * 0.13,
      ringPaint,
    );

    final faintRingPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..color = const Color(0x145E3719)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1.1);
    canvas.drawCircle(
      Offset(size.width * 0.82, size.height * 0.18),
      size.shortestSide * 0.115,
      faintRingPaint,
    );

    final speckPaint = Paint()..color = const Color(0x194D2C12);
    const specks = <Offset>[
      Offset(0.14, 0.12),
      Offset(0.21, 0.88),
      Offset(0.76, 0.78),
      Offset(0.91, 0.44),
      Offset(0.08, 0.56),
      Offset(0.62, 0.07),
    ];
    for (var i = 0; i < specks.length; i++) {
      final p = specks[i];
      canvas.drawCircle(
        Offset(size.width * p.dx, size.height * p.dy),
        i.isEven ? 1.8 : 1.1,
        speckPaint,
      );
    }

    final framePaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0
      ..color = const Color(0x285B3719);
    canvas.drawRect(
      Rect.fromLTWH(10, 10, size.width - 20, size.height - 20),
      framePaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

enum _FlipKind { cover, chapter, illustration, end }

class _FlipSheetData {
  const _FlipSheetData._({
    required this.kind,
    this.title = '',
    this.subtitle = '',
    this.author = '',
    this.chapterTitle,
    this.body = '',
    this.caption = '',
    this.pageNumber,
    this.image,
  });

  factory _FlipSheetData.cover({
    required String title,
    required String subtitle,
    required String author,
    Uint8List? image,
  }) =>
      _FlipSheetData._(
        kind: _FlipKind.cover,
        title: title,
        subtitle: subtitle,
        author: author,
        image: image,
      );

  factory _FlipSheetData.chapter({
    String? chapterTitle,
    required String body,
    required int pageNumber,
  }) =>
      _FlipSheetData._(
        kind: _FlipKind.chapter,
        chapterTitle: chapterTitle,
        body: body,
        pageNumber: pageNumber,
      );

  factory _FlipSheetData.illustration({
    required String caption,
    required Uint8List image,
    required int pageNumber,
  }) =>
      _FlipSheetData._(
        kind: _FlipKind.illustration,
        caption: caption,
        image: image,
        pageNumber: pageNumber,
      );

  factory _FlipSheetData.end({
    required String title,
    required String author,
    required String endNote,
  }) =>
      _FlipSheetData._(
        kind: _FlipKind.end,
        title: title,
        author: author,
        body: endNote,
      );

  final _FlipKind kind;
  final String title, subtitle, author, body, caption;
  final String? chapterTitle;
  final int? pageNumber;
  final Uint8List? image;
}
