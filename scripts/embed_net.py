"""Gera src/embedded_net.h com a rede padrao embutida no executavel.

  python scripts/embed_net.py nets/soberana-3.snn5   (rede da Soberana 3)
"""
import sys
from pathlib import Path

rede = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'nets' / 'soberana-3.snn5'
data = rede.read_bytes()
out = Path(__file__).resolve().parents[1] / 'src' / 'embedded_net.h'
lines = [', '.join(str(b) for b in data[i:i + 32]) for i in range(0, len(data), 32)]
out.write_text(
    '// Gerado por scripts/embed_net.py a partir de ' + rede.name + ' - nao editar.\n'
    '#pragma once\n#include <cstddef>\n'
    f'static const char EMBEDDED_NET_NAME[] = "{rede.name}";\n'
    'static const unsigned char EMBEDDED_NET[] = {\n' + ',\n'.join(lines) + '\n};\n'
    f'static const size_t EMBEDDED_NET_SIZE = {len(data)};\n', encoding='ascii')
print(out, len(data), 'bytes')
