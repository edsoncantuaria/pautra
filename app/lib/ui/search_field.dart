import 'dart:async';

import 'package:flutter/material.dart';

/// Campo de busca com espera curta antes de consultar.
class SearchField extends StatefulWidget {
  const SearchField({super.key, required this.hint, required this.onChanged});

  final String hint;
  final ValueChanged<String> onChanged;

  @override
  State<SearchField> createState() => _SearchFieldState();
}

class _SearchFieldState extends State<SearchField> {
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      decoration: InputDecoration(
        hintText: widget.hint,
        prefixIcon: const Icon(Icons.search),
        isDense: true,
      ),
      textInputAction: TextInputAction.search,
      onChanged: (value) {
        _timer?.cancel();
        _timer = Timer(
          const Duration(milliseconds: 300),
          () => widget.onChanged(value),
        );
      },
    );
  }
}
