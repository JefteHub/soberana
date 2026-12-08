"""Treino da NNUE v3 da Soberana.

Arquitetura (perspectivas, estilo NNUE moderno):
    entrada 128 por perspectiva = 4 tipos (nossa pedra, nossa dama, pedra
    adversaria, dama adversaria) x 32 casas; a perspectiva das pretas gira o
    tabuleiro (casa -> 31 - casa).
    transformador compartilhado 128 -> H, SCReLU, concatena [lado a jogar,
    adversario] -> saida com B buckets pela quantidade de pecas.

Alvo: lambda * sigmoid(escore/K) + (1 - lambda) * resultado.
Exporta o formato binario SNN3 lido por soberana/src/evaluate.cpp.

Uso:
  python tools/train/train.py --data dados/ \
      --hidden 256 --epochs 12 --out nets/minha-rede.snn3
"""
import argparse
import glob
import math
import os
import struct
import time
from pathlib import Path

import numpy as np
import torch
from torch import nn

RECORD = np.dtype([('wm', '<u4'), ('wk', '<u4'), ('bm', '<u4'), ('bk', '<u4'),
                   ('side', 'u1'), ('result', 'u1'), ('score', '<i2')])
QA, QB = 255, 1024
CLIP = 1.98
SHIFTS = np.arange(32, dtype=np.uint32)


def load(data_dir):
    arrays = []
    for path in sorted(glob.glob(os.path.join(data_dir, '*.bin'))):
        size = os.path.getsize(path) // RECORD.itemsize
        if size:
            arrays.append(np.fromfile(path, dtype=RECORD, count=size))
    return np.concatenate(arrays)


def bits(x):
    return ((x[:, None] >> SHIFTS) & 1).astype(np.float32)


def features(batch):
    wm, wk, bm, bk = bits(batch['wm']), bits(batch['wk']), bits(batch['bm']), bits(batch['bk'])
    white = np.concatenate([wm, wk, bm, bk], axis=1)
    black = np.concatenate([bm[:, ::-1], bk[:, ::-1], wm[:, ::-1], wk[:, ::-1]], axis=1)
    stm_white = (batch['side'] == 0)[:, None]
    us = np.where(stm_white, white, black)
    them = np.where(stm_white, black, white)
    count = (np.bitwise_count(batch['wm'] | batch['wk'] | batch['bm'] | batch['bk'])).astype(np.int64)
    return us, them, count


def targets(batch, K, lam):
    stm_white = batch['side'] == 0
    score = np.clip(batch['score'].astype(np.float32), -4000, 4000)
    score = np.where(stm_white, score, -score)
    result = batch['result'].astype(np.float32) / 2
    result = np.where(stm_white, result, 1 - result)
    return lam / (1 + np.exp(-score / K)) + (1 - lam) * result


class Net(nn.Module):
    """v3: ft -> SCReLU -> saida direta por bucket.
    v4 (l1 > 0): soma a saida direta com uma pilha oculta por bucket:
    [us, them] (2H) -> l1 -> CReLU -> l2 -> CReLU -> 1 (estilo Stockfish)."""

    def __init__(self, hidden, buckets, l1=0, l2=0):
        super().__init__()
        self.hidden, self.buckets, self.l1, self.l2 = hidden, buckets, l1, l2
        self.ft = nn.Linear(128, hidden)
        self.out = nn.Linear(2 * hidden, buckets)
        if l1:
            self.h1 = nn.Linear(2 * hidden, l1 * buckets)
            self.h2 = nn.Linear(l1, l2 * buckets)
            self.h3 = nn.Linear(l2, buckets)
            with torch.no_grad():  # comeca neutra: a rede v4 parte da v3
                self.h3.weight.mul_(0.1)
                self.h3.bias.zero_()

    def forward(self, us, them, bucket):
        a = torch.clamp(self.ft(us), 0, 1) ** 2
        b = torch.clamp(self.ft(them), 0, 1) ** 2
        x = torch.cat([a, b], dim=1)
        o = self.out(x).gather(1, bucket[:, None]).squeeze(1)
        if not self.l1:
            return o
        n = x.shape[0]
        h = self.h1(x).view(n, self.buckets, self.l1)
        h = torch.clamp(h.gather(1, bucket[:, None, None].expand(n, 1, self.l1)).squeeze(1), 0, 1)
        w2 = self.h2.weight.view(self.buckets, self.l2, self.l1)[bucket]       # n x l2 x l1
        b2 = self.h2.bias.view(self.buckets, self.l2)[bucket]
        h = torch.clamp(torch.bmm(w2, h[:, :, None]).squeeze(2) + b2, 0, 1)
        w3 = self.h3.weight[bucket]                                            # n x l2
        return o + (w3 * h).sum(1) + self.h3.bias[bucket]

    def clip(self):
        with torch.no_grad():
            for p in (self.ft.weight, self.ft.bias, self.out.weight):
                p.clamp_(-CLIP, CLIP)


def bucket_of(count, buckets):
    return np.minimum(buckets - 1, (count - 1) * buckets // 24)


def fit_k(data, n=400000):
    """Escala K que melhor liga o escore da busca ao resultado da partida."""
    sample = data[np.random.default_rng(0).choice(len(data), min(n, len(data)), replace=False)]
    score = np.clip(sample['score'].astype(np.float64), -4000, 4000)
    result = sample['result'] / 2.0
    best = None
    for K in range(50, 1001, 10):
        p = 1 / (1 + np.exp(-score / K))
        loss = np.mean((p - result) ** 2)
        if best is None or loss < best[1]:
            best = (K, loss)
    return best[0]


def export(net, path, scale):
    if net.l1:
        return export_v4(net, path, scale)
    ft_w = torch.round(net.ft.weight.detach().cpu().T * QA).to(torch.int16).numpy()  # 128 x H
    ft_b = torch.round(net.ft.bias.detach().cpu() * QA).to(torch.int16).numpy()
    out_w = torch.round(net.out.weight.detach().cpu() * QB).to(torch.int16).numpy()  # B x 2H
    out_b = net.out.bias.detach().cpu().numpy().astype(np.float32)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'wb') as f:
        f.write(b'SNN3')
        f.write(struct.pack('<IIIf', 3, net.hidden, net.buckets, scale))
        f.write(np.ascontiguousarray(ft_w).tobytes())
        f.write(ft_b.tobytes())
        f.write(np.ascontiguousarray(out_w).tobytes())
        f.write(out_b.tobytes())


def export_v4(net, path, scale):
    """SNN4 = SNN3 (ft e saida direta inteiros) + pilha oculta em float32."""
    ft_w = torch.round(net.ft.weight.detach().cpu().T * QA).to(torch.int16).numpy()
    ft_b = torch.round(net.ft.bias.detach().cpu() * QA).to(torch.int16).numpy()
    out_w = torch.round(net.out.weight.detach().cpu() * QB).to(torch.int16).numpy()
    out_b = net.out.bias.detach().cpu().numpy().astype(np.float32)
    f32 = lambda t: t.detach().cpu().numpy().astype(np.float32)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'wb') as f:
        f.write(b'SNN4')
        f.write(struct.pack('<IIIfII', 4, net.hidden, net.buckets, scale, net.l1, net.l2))
        for a in (ft_w, ft_b, out_w, out_b):
            f.write(np.ascontiguousarray(a).tobytes())
        for t in (net.h1.weight, net.h1.bias, net.h2.weight, net.h2.bias, net.h3.weight, net.h3.bias):
            f.write(np.ascontiguousarray(f32(t)).tobytes())


def quantized_eval(path, batch):
    """Avaliacao identica a engine (inteira na entrada), para conferir a exportacao."""
    with open(path, 'rb') as f:
        if f.read(4) == b'SNN4':
            return quantized_eval_v4(f, batch)
        f.seek(0)
        assert f.read(4) == b'SNN3'
        _, H, B, scale = struct.unpack('<IIIf', f.read(16))
        W = np.frombuffer(f.read(128 * H * 2), np.int16).reshape(128, H).astype(np.int32)
        b = np.frombuffer(f.read(H * 2), np.int16).astype(np.int32)
        O = np.frombuffer(f.read(B * 2 * H * 2), np.int16).reshape(B, 2 * H).astype(np.int64)
        ob = np.frombuffer(f.read(B * 4), np.float32)
    us, them, count = features(batch)
    au = us.astype(np.int32) @ W + b
    at = them.astype(np.int32) @ W + b
    vu = (np.clip(au, 0, QA) ** 2 + 128) >> 8
    vt = (np.clip(at, 0, QA) ** 2 + 128) >> 8
    bk = bucket_of(count, B)
    s = (vu * O[bk, :H]).sum(1) + (vt * O[bk, H:]).sum(1)
    out = s / ((QA * QA / 256.0) * QB) + ob[bk]
    return np.clip(out * scale, -20000, 20000).astype(np.int32)


def quantized_eval_v4(f, batch):
    _, H, B, scale, L1, L2 = struct.unpack('<IIIfII', f.read(24))
    W = np.frombuffer(f.read(128 * H * 2), np.int16).reshape(128, H).astype(np.int32)
    b = np.frombuffer(f.read(H * 2), np.int16).astype(np.int32)
    O = np.frombuffer(f.read(B * 2 * H * 2), np.int16).reshape(B, 2 * H).astype(np.int64)
    ob = np.frombuffer(f.read(B * 4), np.float32)
    rd = lambda n, shape: np.frombuffer(f.read(n * 4), np.float32).reshape(shape)
    w1, b1 = rd(B * L1 * 2 * H, (B, L1, 2 * H)), rd(B * L1, (B, L1))
    w1 = (np.round(w1.astype(np.float64) * 4096.0) / 4096.0).astype(np.float32)  # engine: 1a camada em int16 (escala 4096)
    w2, b2 = rd(B * L2 * L1, (B, L2, L1)), rd(B * L2, (B, L2))
    w3, b3 = rd(B * L2, (B, L2)), rd(B, (B,))
    us, them, count = features(batch)
    vu = (np.clip(us.astype(np.int32) @ W + b, 0, QA) ** 2 + 128) >> 8
    vt = (np.clip(them.astype(np.int32) @ W + b, 0, QA) ** 2 + 128) >> 8
    bk = bucket_of(count, B)
    s = (vu * O[bk, :H]).sum(1) + (vt * O[bk, H:]).sum(1)
    out = s / ((QA * QA / 256.0) * QB) + ob[bk]
    x = np.concatenate([vu, vt], axis=1).astype(np.float32) / np.float32(QA * QA / 256.0)
    h = np.clip(np.einsum('nij,nj->ni', w1[bk], x) + b1[bk], 0, 1)
    h = np.clip(np.einsum('nij,nj->ni', w2[bk], h) + b2[bk], 0, 1)
    out = out + (w3[bk] * h).sum(1) + b3[bk]
    return np.clip(out * scale, -20000, 20000).astype(np.int32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', required=True)
    ap.add_argument('--hidden', type=int, default=256)
    ap.add_argument('--buckets', type=int, default=8)
    ap.add_argument('--l1', type=int, default=0, help='v4: neuronios da 1a camada oculta (0 = rede v3)')
    ap.add_argument('--l2', type=int, default=32)
    ap.add_argument('--epochs', type=int, default=12)
    ap.add_argument('--batch', type=int, default=16384)
    ap.add_argument('--lr', type=float, default=1e-3)
    ap.add_argument('--lam', type=float, default=0.75, help='peso do escore (1-lam = resultado)')
    ap.add_argument('--scale', type=float, default=400.0)
    ap.add_argument('--K', type=float, default=0, help='0 = ajustar pelos dados')
    ap.add_argument('--threads', type=int, default=12)
    ap.add_argument('--out', required=True)
    ap.add_argument('--device', default='cuda' if torch.cuda.is_available() else 'cpu')
    args = ap.parse_args()
    torch.set_num_threads(args.threads)
    torch.manual_seed(1)

    data = load(args.data)
    rng = np.random.default_rng(1)
    rng.shuffle(data)
    n_val = min(200000, len(data) // 50)
    val, train = data[:n_val], data[n_val:]
    K = args.K or fit_k(train)
    print(f'posicoes: {len(train):,} treino, {len(val):,} validacao | K = {K}', flush=True)

    dev = torch.device(args.device)
    print('dispositivo:', dev, flush=True)
    net = Net(args.hidden, args.buckets, args.l1, args.l2 if args.l1 else 0).to(dev)
    opt = torch.optim.AdamW(net.parameters(), lr=args.lr, weight_decay=0.0)
    steps_per_epoch = len(train) // args.batch
    total = steps_per_epoch * args.epochs
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=total, pct_start=0.05)

    sh = torch.arange(32, device=dev)

    def gpu_batch(chunk):
        # Mesmas entradas e alvos de features()/targets(), calculados na GPU.
        t = {k: torch.from_numpy(chunk[k].astype(np.int64)).to(dev, non_blocking=True) for k in ('wm', 'wk', 'bm', 'bk')}
        b = {k: ((v[:, None] >> sh) & 1).float() for k, v in t.items()}
        white = torch.cat([b['wm'], b['wk'], b['bm'], b['bk']], dim=1)
        black = torch.cat([b['bm'].flip(1), b['bk'].flip(1), b['wm'].flip(1), b['wk'].flip(1)], dim=1)
        stm = torch.from_numpy(chunk['side'] == 0).to(dev)[:, None]
        us, them = torch.where(stm, white, black), torch.where(stm, black, white)
        count = (b['wm'] + b['wk'] + b['bm'] + b['bk']).sum(1).long()
        bk = torch.clamp((count - 1) * args.buckets // 24, max=args.buckets - 1)
        score = torch.from_numpy(chunk['score'].astype(np.float32)).to(dev).clamp(-4000, 4000)
        result = torch.from_numpy(chunk['result'].astype(np.float32)).to(dev) / 2
        s = stm.squeeze(1)
        score = torch.where(s, score, -score)
        result = torch.where(s, result, 1 - result)
        y = args.lam * torch.sigmoid(score / K) + (1 - args.lam) * result
        return us, them, bk, y

    def batch_tensors(chunk):
        if dev.type == 'cuda' or os.environ.get('SOBERANA_TORCH_FEATS'):
            return gpu_batch(chunk)
        us, them, count = features(chunk)
        bk = bucket_of(count, args.buckets)
        y = targets(chunk, K, args.lam)
        return tuple(torch.from_numpy(a).to(dev, non_blocking=True) for a in (us, them, bk, y))

    def evaluate_val():
        net.eval()
        losses = []
        with torch.no_grad():
            for i in range(0, len(val), 65536):
                us, them, bk, y = batch_tensors(val[i:i + 65536])
                p = torch.sigmoid(net(us, them, bk) * args.scale / K)
                losses.append(((p - y) ** 2).mean().item() * len(y))
        net.train()
        return sum(losses) / len(val)

    print(f'epoca 0 | val {evaluate_val():.5f}', flush=True)
    for epoch in range(1, args.epochs + 1):
        started = time.time()
        perm = rng.permutation(len(train))
        running = 0.0
        for step in range(steps_per_epoch):
            idx = perm[step * args.batch:(step + 1) * args.batch]
            us, them, bk, y = batch_tensors(train[idx])
            p = torch.sigmoid(net(us, them, bk) * args.scale / K)
            loss = ((p - y) ** 2).mean()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            sched.step()
            net.clip()
            running += loss.item()
        v = evaluate_val()
        print(f'epoca {epoch} | treino {running / steps_per_epoch:.5f} | val {v:.5f} | '
              f'lr {sched.get_last_lr()[0]:.2e} | {time.time() - started:.0f}s', flush=True)
        export(net, args.out, args.scale)
        torch.save(net.state_dict(), args.out + ".pt")

    # Conferencia: rede float x rede quantizada exportada.
    chunk = val[:20000]
    us, them, bk, _ = batch_tensors(chunk)
    with torch.no_grad():
        f = (net(us, them, bk) * args.scale).cpu().numpy()
    q = quantized_eval(args.out, chunk)
    print(f'quantizacao: erro medio {np.abs(f - q).mean():.2f} cp, maximo {np.abs(f - q).max():.1f} cp')
    print(f'exportado: {args.out}')


if __name__ == '__main__':
    main()
