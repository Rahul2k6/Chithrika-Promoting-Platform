import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../widgets/magazine_flip_book.dart';

// Required packages in pubspec.yaml (in addition to existing ones):
//   supabase_flutter: (already integrated in your app)
//   audioplayers: ^6.1.0 (for natural built-in page-shift sounds)
//
// Run frontend/supabase_schema.sql once in your Supabase SQL Editor to create
// the `author_books` table, RLS policies, `get_shared_book` RPC, and the
// `chithrika-books` Storage bucket.

const _authorBlack = Color(0xFF0F0F11);
const _authorSurface = Color(0xFF19191C);
const _authorBorder = Color(0xFF34343B);
const _authorGold = Color(0xFFD5AF76);
const _authorMuted = Color(0xFF9E9B95);

const _booksTable = 'author_books';
const _booksBucket = 'chithrika-books';
const _maxImageBytes = 5 * 1024 * 1024;
const _publicBaseUrl = 'https://chithrika.netlify.app';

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
      // Soft breathy envelope peaking gently like a lifted sheet of paper.
      final attack = math.pow(t, 0.75).toDouble();
      final release = math.pow(1.0 - t, 1.85).toDouble();
      final env = math.sin(math.pi * t) * attack * release;

      // White noise shaped into a soft warm band-pass rustle.
      final white = rng.nextDouble() * 2.0 - 1.0;
      lp += (white - lp) * (0.18 + brightFactor * 0.22);
      final band = lp - prevLp * 0.72;
      prevLp = lp;

      // Subtle second flutter near the end of the turn.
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
    byteData.setUint32(16, 16, Endian.little); // PCM chunk size
    byteData.setUint16(20, 1, Endian.little); // PCM format
    byteData.setUint16(22, 1, Endian.little); // Mono
    byteData.setUint32(24, sampleRate, Endian.little);
    byteData.setUint32(28, sampleRate * 2, Endian.little); // Byte rate
    byteData.setUint16(32, 2, Endian.little); // Block align
    byteData.setUint16(34, 16, Endian.little); // Bits per sample
    writeAscii(36, 'data');
    byteData.setUint32(40, dataSize, Endian.little);

    for (var i = 0; i < sampleCount; i++) {
      byteData.setInt16(44 + i * 2, pcm[i], Endian.little);
    }

    return byteData.buffer.asUint8List();
  }
}

class AuthorScreen extends StatefulWidget {
  const AuthorScreen({super.key, this.onPlayPageRustle});

  /// Optional audio hook triggered when a page turn completes.
  /// If omitted, a natural built-in paper-shift sound plays automatically.
  final VoidCallback? onPlayPageRustle;

  @override
  State<AuthorScreen> createState() => _AuthorScreenState();
}

class _AuthorScreenState extends State<AuthorScreen> {
  final SupabaseClient _supabase = Supabase.instance.client;
  final _PageTurnSoundEngine _soundEngine = _PageTurnSoundEngine();
  final math.Random _tokenRng = math.Random.secure();

  List<Map<String, dynamic>> _books = <Map<String, dynamic>>[];
  Map<String, dynamic>? _book;

  final TextEditingController _titleController = TextEditingController();
  final TextEditingController _subtitleController = TextEditingController();
  final TextEditingController _authorController = TextEditingController();
  final TextEditingController _endNoteController = TextEditingController();
  final TextEditingController _chapterTitleController = TextEditingController();
  final TextEditingController _bodyController = TextEditingController();

  final Map<String, Uint8List> _imageBytesCache = <String, Uint8List>{};

  Timer? _saveTimer;

  _LibraryFilter _filter = _LibraryFilter.all;
  int _chapterIndex = 0;
  int _flipPageIndex = 0;

  bool _loading = true;
  bool _saving = false;
  bool _saveError = false;
  bool _uploadingAsset = false;
  bool _flipPreview = false;
  bool _landscapePreview = false;
  bool _soundEnabled = true;
  bool _bold = false;
  bool _italic = false;
  String? _loadError;

  _PaperTheme _paperTheme = _PaperTheme.ivory;

  bool get _desktop => MediaQuery.sizeOf(context).width >= 920;

  User? get _user => _supabase.auth.currentUser;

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

  String _generateRandomToken(int length) {
    const chars =
        'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    return List<String>.generate(
      length,
      (_) => chars[_tokenRng.nextInt(chars.length)],
    ).join();
  }

  String _publicBookUrl(String bookId) => '$_publicBaseUrl/books/$bookId';

  String _privateShareUrl(String shareToken) =>
      '$_publicBaseUrl/read/private?token=$shareToken';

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
    book['title'] = (book['title'] ?? 'Untitled Novel').toString();
    book['subtitle'] = (book['subtitle'] ?? '').toString();
    book['description'] = (book['description'] ?? '').toString();
    book['author_name'] = (book['author_name'] ?? '').toString();
    book['author_bio'] = (book['author_bio'] ?? '').toString();
    book['category'] = _bookCategories.contains(book['category'])
        ? book['category']
        : 'Fiction';
    book['language'] = _bookLanguages.contains(book['language'])
        ? book['language']
        : 'English';
    book['end_note'] = (book['end_note'] ?? 'THE END').toString();
    book['paper_theme'] = _PaperTheme.fromRaw(book['paper_theme']).id;
    book['status'] = (book['status'] ?? 'draft').toString();
    book['visibility'] =
        (book['visibility'] ?? 'public') == 'private' ? 'private' : 'public';
    book['pricing_mode'] =
        (book['pricing_mode'] ?? 'free') == 'paid' ? 'paid' : 'free';
    book['price_cents'] = (book['price_cents'] is num)
        ? (book['price_cents'] as num).toInt()
        : 0;
    book['currency'] = (book['currency'] ?? 'INR').toString();
    book['chapters'] = _normaliseChapters(book['chapters']);
    return book;
  }

  Future<void> _loadBooks() async {
    final user = _user;
    if (user == null) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _loadError = null;
        _books = <Map<String, dynamic>>[];
      });
      return;
    }

    if (mounted) {
      setState(() {
        _loading = true;
        _loadError = null;
      });
    }

    try {
      final rows = await _supabase
          .from(_booksTable)
          .select()
          .eq('owner_id', user.id)
          .order('updated_at', ascending: false);

      final books = rows
          .whereType<Map>()
          .map((item) => _normaliseBook(Map<String, dynamic>.from(item)))
          .toList();

      if (!mounted) return;
      setState(() {
        _books = books;
        _loading = false;
      });
    } on PostgrestException catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _loadError = e.message.isNotEmpty
            ? e.message
            : 'Could not load your cloud library from Supabase.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _loadError = 'Could not reach Supabase. Check your connection and retry.';
      });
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
    _book!['author_name'] = _authorController.text;
    _book!['end_note'] = _endNoteController.text;
    _book!['paper_theme'] = _paperTheme.id;
  }

  void _scheduleSave() {
    _saveTimer?.cancel();
    _saveTimer = Timer(const Duration(milliseconds: 900), () {
      unawaited(_saveCurrentBook());
    });
  }

  Future<bool> _saveCurrentBook({bool showMessage = false}) async {
    final user = _user;
    final book = _book;
    if (user == null || book == null) return false;
    final bookId = (book['id'] ?? '').toString();
    if (bookId.isEmpty) return false;

    _syncControllersToBook();
    if (mounted) {
      setState(() {
        _saving = true;
        _saveError = false;
      });
    }

    try {
      final updated = await _supabase
          .from(_booksTable)
          .update(<String, dynamic>{
            'title': book['title'],
            'subtitle': book['subtitle'],
            'description': book['description'],
            'author_name': book['author_name'],
            'author_bio': book['author_bio'],
            'category': book['category'],
            'language': book['language'],
            'end_note': book['end_note'],
            'paper_theme': book['paper_theme'],
            'cover_url': book['cover_url'],
            'cover_path': book['cover_path'],
            'chapters': book['chapters'],
          })
          .eq('id', bookId)
          .eq('owner_id', user.id)
          .select()
          .single();

      final normalised = _normaliseBook(Map<String, dynamic>.from(updated));
      if (!mounted) return true;
      setState(() {
        _book = normalised;
        final idx = _books.indexWhere((b) => b['id'] == bookId);
        if (idx >= 0) {
          _books[idx] = normalised;
        }
        _saving = false;
        _saveError = false;
      });
      if (showMessage) _message('Saved to Supabase cloud.');
      return true;
    } catch (_) {
      if (!mounted) return false;
      setState(() {
        _saving = false;
        _saveError = true;
      });
      if (showMessage) {
        _message('Cloud save failed. Check connection and try again.');
      }
      return false;
    }
  }

  Future<void> _setPaperTheme(_PaperTheme theme) async {
    if (_book == null) return;
    _saveTimer?.cancel();
    setState(() => _paperTheme = theme);
    _book!['paper_theme'] = theme.id;
    await _saveCurrentBook();
  }

  Future<void> _createBook() async {
    final user = _user;
    if (user == null) {
      _message('Please sign in to create a book on the cloud.');
      return;
    }

    final result = await showDialog<_NewBookDraft>(
      context: context,
      builder: (_) => const _NewBookDialog(),
    );
    if (result == null || !mounted) return;

    setState(() => _saving = true);
    try {
      final inserted = await _supabase
          .from(_booksTable)
          .insert(<String, dynamic>{
            'owner_id': user.id,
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
            'chapters': <Map<String, dynamic>>[
              <String, dynamic>{
                'id': 'ch_1',
                'title': 'Chapter I',
                'body': '',
                'images': <dynamic>[],
              },
            ],
          })
          .select()
          .single();

      final book = _normaliseBook(Map<String, dynamic>.from(inserted));
      if (!mounted) return;
      setState(() {
        _books.insert(0, book);
        _saving = false;
      });
      await _openBook(book);
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      _message('Could not create book on Supabase.');
    }
  }

  Future<void> _openBook(Map<String, dynamic> book) async {
    _saveTimer?.cancel();
    if (_book != null) {
      await _saveCurrentBook();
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
      _paperTheme = _PaperTheme.fromRaw(selected['paper_theme']);
      _chapterIndex = 0;
      _flipPageIndex = 0;
      _flipPreview = false;
      _landscapePreview = false;
      _saveError = false;
      _bold = false;
      _italic = false;
      _titleController.text = (selected['title'] ?? '').toString();
      _subtitleController.text = (selected['subtitle'] ?? '').toString();
      _authorController.text = (selected['author_name'] ?? '').toString();
      _endNoteController.text = (selected['end_note'] ?? 'THE END').toString();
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
    await _saveCurrentBook();
    if (!mounted) return;
    setState(() {
      _book = null;
      _flipPreview = false;
      _landscapePreview = false;
      _flipPageIndex = 0;
    });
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
    await _saveCurrentBook();
  }

  Future<void> _addChapter() async {
    if (_book == null) return;
    _saveTimer?.cancel();
    _syncControllersToBook();
    final chapters = _chapters;
    final newId = 'ch_${DateTime.now().microsecondsSinceEpoch}';
    chapters.add(<String, dynamic>{
      'id': newId,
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
    await _saveCurrentBook();
  }

  Future<void> _deleteChapter() async {
    final chapters = _chapters;
    if (_book == null || chapters.length <= 1) {
      _message('A book needs at least one chapter.');
      return;
    }
    final confirmed = await _confirm(
      'Delete chapter?',
      'Remove this chapter and its illustrations from the cloud book.',
    );
    if (!confirmed || !mounted) return;

    _saveTimer?.cancel();
    final removed = chapters.removeAt(_chapterIndex);
    final removedImages = removed['images'] as List<dynamic>? ?? <dynamic>[];
    final pathsToRemove = removedImages
        .whereType<Map>()
        .map((img) => (img['path'] ?? '').toString())
        .where((p) => p.isNotEmpty)
        .toList();

    _book!['chapters'] = chapters;
    _chapterIndex = (_chapterIndex - 1).clamp(0, chapters.length - 1).toInt();
    setState(() {
      _chapterTitleController.text =
          (chapters[_chapterIndex]['title'] ?? '').toString();
      _bodyController.text = (chapters[_chapterIndex]['body'] ?? '').toString();
      _flipPreview = false;
    });
    await _saveCurrentBook();

    if (pathsToRemove.isNotEmpty) {
      try {
        await _supabase.storage.from(_booksBucket).remove(pathsToRemove);
      } catch (_) {}
    }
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
    final user = _user;
    if (user == null) return;
    final confirmed = await _confirm(
      'Delete book?',
      'This permanently deletes this book and its uploaded images from Supabase cloud.',
    );
    if (!confirmed || !mounted) return;

    final bookId = (book['id'] ?? '').toString();
    final paths = <String>[];
    final coverPath = (book['cover_path'] ?? '').toString();
    if (coverPath.isNotEmpty) paths.add(coverPath);
    for (final ch in _normaliseChapters(book['chapters'])) {
      final imgs = ch['images'] as List<dynamic>? ?? <dynamic>[];
      for (final img in imgs) {
        if (img is Map) {
          final p = (img['path'] ?? '').toString();
          if (p.isNotEmpty) paths.add(p);
        }
      }
    }

    try {
      await _supabase
          .from(_booksTable)
          .delete()
          .eq('id', bookId)
          .eq('owner_id', user.id);

      if (paths.isNotEmpty) {
        try {
          await _supabase.storage.from(_booksBucket).remove(paths);
        } catch (_) {}
      }

      if (!mounted) return;
      setState(() {
        _books.removeWhere((b) => b['id'] == bookId);
        if (_book?['id'] == bookId) {
          _book = null;
          _flipPreview = false;
        }
      });
      _message('Book deleted.');
    } catch (_) {
      _message('Could not delete book from Supabase.');
    }
  }

  _DetectedImage? _detectImageType(Uint8List bytes) {
    if (bytes.length >= 3 &&
        bytes[0] == 0xFF &&
        bytes[1] == 0xD8 &&
        bytes[2] == 0xFF) {
      return const _DetectedImage(mime: 'image/jpeg', ext: 'jpg');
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
      return const _DetectedImage(mime: 'image/png', ext: 'png');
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
      return const _DetectedImage(mime: 'image/webp', ext: 'webp');
    }
    return null;
  }

  Future<Map<String, String>?> _uploadImageToCloud({
    required Uint8List bytes,
    required String folder,
    required String prefix,
  }) async {
    final user = _user;
    if (user == null) return null;
    final info = _detectImageType(bytes);
    if (info == null) {
      _message('Please choose a valid JPEG, PNG, or WebP image.');
      return null;
    }
    if (bytes.length > _maxImageBytes) {
      _message('Image exceeds the 5 MB cloud limit.');
      return null;
    }

    final objectPath =
        '${user.id}/$folder/${prefix}_${_generateRandomToken(12)}.${info.ext}';
    await _supabase.storage.from(_booksBucket).uploadBinary(
          objectPath,
          bytes,
          fileOptions: FileOptions(contentType: info.mime, upsert: false),
        );
    final url = _supabase.storage.from(_booksBucket).getPublicUrl(objectPath);
    _imageBytesCache[url] = bytes;
    return <String, String>{'path': objectPath, 'url': url};
  }

  Future<void> _pickCoverImage() async {
    if (_book == null || _uploadingAsset) return;
    final bookId = (_book!['id'] ?? '').toString();
    try {
      final file = await FilePicker.pickFile(type: FileType.image);
      if (file == null) return;
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty || !mounted) return;

      setState(() => _uploadingAsset = true);
      final oldPath = (_book!['cover_path'] ?? '').toString();
      final uploaded = await _uploadImageToCloud(
        bytes: bytes,
        folder: bookId,
        prefix: 'cover',
      );
      if (uploaded == null || !mounted) return;

      _book!['cover_url'] = uploaded['url'];
      _book!['cover_path'] = uploaded['path'];
      setState(() {});
      await _saveCurrentBook(showMessage: true);

      if (oldPath.isNotEmpty) {
        try {
          await _supabase.storage.from(_booksBucket).remove(<String>[oldPath]);
        } catch (_) {}
      }
    } catch (_) {
      _message('Could not upload cover image to Supabase.');
    } finally {
      if (mounted) setState(() => _uploadingAsset = false);
    }
  }

  Future<void> _insertImage() async {
    if (_book == null || _uploadingAsset) return;
    final bookId = (_book!['id'] ?? '').toString();
    final chapters = _chapters;
    if (_chapterIndex < 0 || _chapterIndex >= chapters.length) return;

    try {
      final file = await FilePicker.pickFile(type: FileType.image);
      if (file == null) return;
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty || !mounted) return;

      setState(() => _uploadingAsset = true);
      final chapterId = (chapters[_chapterIndex]['id'] ?? 'ch_$_chapterIndex')
          .toString();
      final uploaded = await _uploadImageToCloud(
        bytes: bytes,
        folder: '$bookId/$chapterId',
        prefix: 'img',
      );
      if (uploaded == null || !mounted) return;

      final images = List<dynamic>.from(
        chapters[_chapterIndex]['images'] as List<dynamic>? ?? <dynamic>[],
      );
      images.add(<String, dynamic>{
        'name': file.name,
        'url': uploaded['url'],
        'path': uploaded['path'],
      });
      chapters[_chapterIndex]['images'] = images;
      _book!['chapters'] = chapters;
      setState(() {});
      await _saveCurrentBook(showMessage: true);
    } catch (_) {
      _message('Unable to upload illustration to Supabase.');
    } finally {
      if (mounted) setState(() => _uploadingAsset = false);
    }
  }

  Future<void> _removeImage(int index) async {
    final chapters = _chapters;
    if (_chapterIndex < 0 || _chapterIndex >= chapters.length) return;
    final images = List<dynamic>.from(
      chapters[_chapterIndex]['images'] as List<dynamic>? ?? <dynamic>[],
    );
    if (index < 0 || index >= images.length) return;
    final removed = images.removeAt(index);
    chapters[_chapterIndex]['images'] = images;
    _book!['chapters'] = chapters;
    setState(() {});
    await _saveCurrentBook();

    if (removed is Map) {
      final path = (removed['path'] ?? '').toString();
      final url = (removed['url'] ?? '').toString();
      _imageBytesCache.remove(url);
      if (path.isNotEmpty) {
        try {
          await _supabase.storage.from(_booksBucket).remove(<String>[path]);
        } catch (_) {}
      }
    }
  }

  Future<Uint8List?> _loadImageBytes(String? url, String? path) async {
    if (url != null && url.isNotEmpty && _imageBytesCache.containsKey(url)) {
      return _imageBytesCache[url];
    }
    if (path != null && path.isNotEmpty) {
      try {
        final bytes =
            await _supabase.storage.from(_booksBucket).download(path);
        if (bytes.isNotEmpty) {
          if (url != null && url.isNotEmpty) {
            _imageBytesCache[url] = bytes;
          }
          return bytes;
        }
      } catch (_) {}
    }
    return null;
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
    final coverUrl = (_book?['cover_url'] ?? '').toString();

    final sheets = <_FlipSheetData>[
      _FlipSheetData.cover(
        title: title,
        subtitle: subtitle,
        author: author,
        imageUrl: coverUrl.isNotEmpty ? coverUrl : null,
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
        if (img is! Map) continue;
        final url = (img['url'] ?? '').toString();
        if (url.isEmpty) continue;
        sheets.add(
          _FlipSheetData.illustration(
            caption: chapterTitle,
            imageUrl: url,
            pageNumber: pageCounter++,
          ),
        );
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

  Widget _renderSheetImage(String url) {
    final cached = _imageBytesCache[url];
    if (cached != null) {
      return Image.memory(cached, fit: BoxFit.contain);
    }
    return Image.network(
      url,
      fit: BoxFit.contain,
      loadingBuilder: (_, child, progress) {
        if (progress == null) return child;
        return const Center(
          child: SizedBox(
            width: 24,
            height: 24,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: _authorGold,
            ),
          ),
        );
      },
      errorBuilder: (_, __, ___) => const Center(
        child: Icon(Icons.broken_image_outlined, color: _authorMuted, size: 32),
      ),
    );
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
            if (sheet.imageUrl != null) ...[
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: _renderSheetImage(sheet.imageUrl!),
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
            Expanded(child: _renderSheetImage(sheet.imageUrl!)),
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
      unawaited(_saveCurrentBook());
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
                decoration: pw.BoxDecoration(
                  shape: pw.BoxShape.circle,
                  color: const PdfColor(0.49, 0.31, 0.16, 0.06),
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
    await _saveCurrentBook();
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

      final coverBytes = await _loadImageBytes(
        _book?['cover_url']?.toString(),
        _book?['cover_path']?.toString(),
      );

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
          if (img is! Map) continue;
          final bytes = await _loadImageBytes(
            img['url']?.toString(),
            img['path']?.toString(),
          );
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
    await _saveCurrentBook();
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
                'Download a PDF or publish smoothly to Supabase cloud',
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
                Icons.cloud_upload_outlined,
                color: _authorGold,
              ),
              title: const Text('Publish Book'),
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
    final user = _user;
    if (user == null) {
      _message('Sign in to publish your book.');
      return;
    }

    final bookId = (targetBook['id'] ?? '').toString();
    final updated = await showDialog<Map<String, dynamic>>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _PublishSimpleDialog(
        book: targetBook,
        onPublish: (form) async {
          final isPrivate = form.visibility == 'private';
          final existingToken = (targetBook['share_token'] ?? '').toString();
          final shareToken = isPrivate
              ? (existingToken.isNotEmpty
                  ? existingToken
                  : _generateRandomToken(28))
              : null;

          final row = await _supabase
              .from(_booksTable)
              .update(<String, dynamic>{
                'title': form.title,
                'description': form.description,
                'category': form.category,
                'language': form.language,
                'author_name': form.authorName,
                'author_bio': form.authorBio,
                'visibility': form.visibility,
                'status': 'published',
                'share_token': shareToken,
                'published_at': DateTime.now().toUtc().toIso8601String(),
              })
              .eq('id', bookId)
              .eq('owner_id', user.id)
              .select()
              .single();

          return _normaliseBook(Map<String, dynamic>.from(row));
        },
      ),
    );

    if (!mounted || updated == null) return;
    setState(() {
      final idx = _books.indexWhere((b) => b['id'] == bookId);
      if (idx >= 0) _books[idx] = updated;
      if (_book?['id'] == bookId) {
        _book = updated;
        _titleController.text = (updated['title'] ?? '').toString();
        _authorController.text = (updated['author_name'] ?? '').toString();
      }
    });

    final isPrivate = updated['visibility'] == 'private';
    final shareUrl = isPrivate
        ? _privateShareUrl((updated['share_token'] ?? '').toString())
        : _publicBookUrl(bookId);

    await showDialog<void>(
      context: context,
      builder: (_) => _PublishedLinkDialog(
        title: (updated['title'] ?? 'Your book').toString(),
        isPrivate: isPrivate,
        link: shareUrl,
      ),
    );
  }

  Future<void> _updateBookCloud(
    Map<String, dynamic> book,
    Map<String, dynamic> patch, {
    String? successMessage,
  }) async {
    final user = _user;
    if (user == null) return;
    final bookId = (book['id'] ?? '').toString();
    try {
      final row = await _supabase
          .from(_booksTable)
          .update(patch)
          .eq('id', bookId)
          .eq('owner_id', user.id)
          .select()
          .single();
      final normalised = _normaliseBook(Map<String, dynamic>.from(row));
      if (!mounted) return;
      setState(() {
        final idx = _books.indexWhere((b) => b['id'] == bookId);
        if (idx >= 0) _books[idx] = normalised;
        if (_book?['id'] == bookId) _book = normalised;
      });
      if (successMessage != null) _message(successMessage);
    } catch (_) {
      _message('Could not update book on Supabase.');
    }
  }

  Future<void> _copyText(String label, String text) async {
    await Clipboard.setData(ClipboardData(text: text));
    _message('$label copied.');
  }

  Future<void> _openManageSheet(Map<String, dynamic> target) async {
    final bookId = (target['id'] ?? '').toString();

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
          final shareToken = (current['share_token'] ?? '').toString();
          final link = isPrivate
              ? (shareToken.isNotEmpty ? _privateShareUrl(shareToken) : '')
              : _publicBookUrl(bookId);

          Future<void> refresh(Map<String, dynamic> patch, String msg) async {
            await _updateBookCloud(current, patch, successMessage: msg);
            if (sheetCtx.mounted) setSheetState(() {});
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
                  const Text(
                    'Free now · Schema ready for paid mode later',
                    style: TextStyle(fontSize: 11.5, color: _authorMuted),
                  ),
                  const SizedBox(height: 16),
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
                        onPressed: () {
                          Navigator.pop(sheetCtx);
                          unawaited(_openBook(current));
                        },
                        icon: const Icon(Icons.edit_outlined, size: 17),
                        label: const Text('Edit'),
                      ),
                      FilledButton.icon(
                        onPressed: () {
                          if (!isPublished) {
                            Navigator.pop(sheetCtx);
                            unawaited(_openPublishDialog(current));
                          } else {
                            unawaited(
                              refresh(
                                <String, dynamic>{'status': 'unpublished'},
                                'Book unpublished.',
                              ),
                            );
                          }
                        },
                        icon: Icon(
                          isPublished
                              ? Icons.visibility_off_outlined
                              : Icons.cloud_upload_outlined,
                          size: 17,
                        ),
                        label: Text(isPublished ? 'Unpublish' : 'Publish'),
                      ),
                      OutlinedButton.icon(
                        onPressed: () {
                          final nextPrivate = !isPrivate;
                          final patch = <String, dynamic>{
                            'visibility': nextPrivate ? 'private' : 'public',
                          };
                          if (nextPrivate && shareToken.isEmpty) {
                            patch['share_token'] = _generateRandomToken(28);
                          }
                          unawaited(
                            refresh(
                              patch,
                              nextPrivate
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
                      if (isPrivate)
                        OutlinedButton.icon(
                          onPressed: () async {
                            final ok = await _confirm(
                              'Regenerate share link?',
                              'The old link will stop working immediately.',
                            );
                            if (!ok) return;
                            await refresh(
                              <String, dynamic>{
                                'share_token': _generateRandomToken(28),
                              },
                              'New private share link ready.',
                            );
                          },
                          icon: const Icon(Icons.refresh, size: 17),
                          label: const Text('New Private Link'),
                        ),
                      TextButton.icon(
                        onPressed: () {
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
                ],
              ),
            ),
          );
        },
      ),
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

  Widget _buildSignInRequired() {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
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
              const Icon(Icons.cloud_outlined, size: 46, color: _authorGold),
              const SizedBox(height: 14),
              const Text(
                'Sign in to continue',
                style: TextStyle(fontFamily: 'Georgia', fontSize: 20),
              ),
              const SizedBox(height: 8),
              const Text(
                'Your books, themes, covers, and published links are synced directly to your Supabase cloud account.',
                textAlign: TextAlign.center,
                style: TextStyle(color: _authorMuted, fontSize: 13),
              ),
              const SizedBox(height: 18),
              FilledButton.icon(
                onPressed: _loadBooks,
                icon: const Icon(Icons.refresh),
                label: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLibrary() {
    if (_user == null) return _buildSignInRequired();

    final visibleBooks = _filteredBooks;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1050),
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
                        'Write, preview in landscape, export PDF, or publish on Supabase cloud',
                        style: TextStyle(color: _authorMuted, fontSize: 13),
                      ),
                    ],
                  ),
                ),
                FilledButton.icon(
                  onPressed: _saving ? null : _createBook,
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
            if (_loadError != null) ...[
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.red.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: Colors.redAccent.withValues(alpha: 0.5),
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        _loadError!,
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                    TextButton(
                      onPressed: _loadBooks,
                      child: const Text('Retry'),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
            ],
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
                      'Create a novel to write, save to cloud, and publish smoothly.',
                      style: TextStyle(color: _authorMuted),
                    ),
                  ],
                ),
              ),
            ...visibleBooks.map((book) {
              final chapters = _normaliseChapters(book['chapters']);
              final theme = _PaperTheme.fromRaw(book['paper_theme']);
              final status = (book['status'] ?? 'draft').toString();
              final isPrivate = book['visibility'] == 'private';
              final coverUrl = (book['cover_url'] ?? '').toString();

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
                  leading: coverUrl.isNotEmpty
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.network(
                            coverUrl,
                            width: 42,
                            height: 54,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const CircleAvatar(
                              backgroundColor: Color(0xFF2E261A),
                              child: Icon(Icons.menu_book, color: _authorGold),
                            ),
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
                  subtitle: Text(
                    '${chapters.length} chapters · ${theme.label} · Synced to cloud',
                  ),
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
            onPressed: _uploadingAsset ? null : _pickCoverImage,
            icon: const Icon(Icons.book_outlined),
          ),
          IconButton(
            tooltip: 'Insert chapter image',
            onPressed: _uploadingAsset ? null : _insertImage,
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
          if (_saving || _uploadingAsset)
            const SizedBox(
              width: 15,
              height: 15,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: _authorGold,
              ),
            )
          else if (_saveError)
            TextButton(
              onPressed: () => unawaited(_saveCurrentBook(showMessage: true)),
              child: const Text(
                'Retry sync',
                style: TextStyle(color: Colors.orangeAccent, fontSize: 11),
              ),
            )
          else
            const Text(
              'Cloud saved',
              style: TextStyle(color: _authorMuted, fontSize: 11),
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
    final coverUrl = (_book?['cover_url'] ?? '').toString();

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
                        onPressed: _uploadingAsset ? null : _pickCoverImage,
                        icon: const Icon(Icons.upload, size: 16),
                        label: Text(
                          coverUrl.isEmpty ? 'Cover art' : 'Change art',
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
                fontStyle: _italic ? FontStyle.italic : FontStyle.normal,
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
                  final img = images[idx];
                  if (img is! Map) return const SizedBox.shrink();
                  final url = (img['url'] ?? '').toString();
                  if (url.isEmpty) return const SizedBox.shrink();
                  return Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(9),
                        child: SizedBox(
                          width: 150,
                          height: 120,
                          child: _renderSheetImage(url),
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
            : _book == null
                ? _buildLibrary()
                : _buildEditor(),
      ),
    );
  }
}

class _DetectedImage {
  const _DetectedImage({required this.mime, required this.ext});
  final String mime;
  final String ext;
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
  const _NewBookDialog();

  @override
  State<_NewBookDialog> createState() => _NewBookDialogState();
}

class _NewBookDialogState extends State<_NewBookDialog> {
  final _title = TextEditingController();
  final _subtitle = TextEditingController();
  final _author = TextEditingController();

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
  String? _error;

  @override
  void initState() {
    super.initState();
    _titleCtrl =
        TextEditingController(text: (widget.book['title'] ?? '').toString());
    _descCtrl = TextEditingController(
      text: (widget.book['description'] ?? '').toString(),
    );
    _authorCtrl = TextEditingController(
      text: (widget.book['author_name'] ?? '').toString(),
    );
    _bioCtrl = TextEditingController(
      text: (widget.book['author_bio'] ?? '').toString(),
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
      _error = null;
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
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Could not publish right now. Please check your connection.';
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
                  if (_error != null) ...[
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(10),
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: Colors.red.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: Colors.redAccent.withValues(alpha: 0.55),
                        ),
                      ),
                      child: Text(
                        _error!,
                        style: const TextStyle(fontSize: 12.5),
                      ),
                    ),
                  ],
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
                        ? 'You will get a private link you can share with selected readers. You can regenerate it anytime.'
                        : 'No key needed. Anyone can open and read your book smoothly.',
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
                          value: _category,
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
                          value: _language,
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
                    validator: (v) => (v ?? '').trim().isEmpty
                        ? 'Enter your author name.'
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
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.cloud_done_outlined, size: 18),
            label: Text(_submitting ? 'Publishing…' : 'Publish Now'),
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
            isPrivate ? 'Private Link Ready' : 'Published Publicly',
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
                  ? '"$title" is private. Share this link with anyone you want to let read it.'
                  : '"$title" is live for everyone to open and read smoothly — no key required.',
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
    this.imageUrl,
  });

  factory _FlipSheetData.cover({
    required String title,
    required String subtitle,
    required String author,
    String? imageUrl,
  }) =>
      _FlipSheetData._(
        kind: _FlipKind.cover,
        title: title,
        subtitle: subtitle,
        author: author,
        imageUrl: imageUrl,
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
    required String imageUrl,
    required int pageNumber,
  }) =>
      _FlipSheetData._(
        kind: _FlipKind.illustration,
        caption: caption,
        imageUrl: imageUrl,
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
  final String? imageUrl;
}
