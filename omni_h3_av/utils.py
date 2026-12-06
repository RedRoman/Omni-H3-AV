"""Utility helpers for checkpoint verification and media I/O."""
from __future__ import annotations

import hashlib
import json
import struct
from pathlib import Path
from typing import Any


def sha256_file(path: Path) -> str:
    """Compute SHA-256 hex digest for a file in 1 MiB streaming chunks."""
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while True:
            block = handle.read(1 << 20)
            if not block:
                break
            digest.update(block)
    return digest.hexdigest()


def inspect_safetensors_file(path: Path) -> dict[str, Any]:
    """Validate safetensors framing, JSON header, and exact payload byte length.

    Raises:
        ValueError: If header framing is invalid or the file is truncated/corrupted.
    """
    path = Path(path)
    file_size = path.stat().st_size
    if file_size < 16:
        raise ValueError(f"File too small to be a valid safetensors archive: {path} ({file_size} bytes)")

    with open(path, "rb") as handle:
        header_len = struct.unpack("<Q", handle.read(8))[0]
        if header_len == 0 or 8 + header_len > file_size:
            raise ValueError(
                f"Invalid safetensors header length {header_len} for {path.name} (file size {file_size} bytes)"
            )
        header_raw = handle.read(header_len)

    header = json.loads(header_raw.decode("utf-8"))
    if not isinstance(header, dict):
        raise ValueError(f"Expected dict safetensors header in {path.name}")

    max_data_end = 0
    tensor_count = 0
    total_params = 0
    tensors: dict[str, dict[str, Any]] = {}
    for name, info in header.items():
        if name == "__metadata__":
            continue
        offsets = info.get("data_offsets")
        if not isinstance(offsets, list) or len(offsets) != 2:
            raise ValueError(f"Malformed data_offsets for tensor {name} in {path.name}")
        start, end = int(offsets[0]), int(offsets[1])
        if start < 0 or end < start:
            raise ValueError(f"Invalid byte range [{start}, {end}] for tensor {name} in {path.name}")
        max_data_end = max(max_data_end, end)
        shape = [int(d) for d in info.get("shape", [])]
        numel = 1
        for dim in shape:
            numel *= dim
        total_params += numel
        tensor_count += 1
        tensors[name] = {"dtype": info.get("dtype"), "shape": shape, "bytes": end - start}

    expected_len = 8 + header_len + max_data_end
    if expected_len != file_size:
        raise ValueError(
            f"Truncated or malformed safetensors payload in {path.name}: "
            f"expected {expected_len} bytes, found {file_size} bytes"
        )

    return {
        "path": str(path),
        "file_size": file_size,
        "header_len": header_len,
        "tensor_count": tensor_count,
        "total_params": total_params,
        "metadata": header.get("__metadata__", {}),
        "tensors": tensors,
    }
