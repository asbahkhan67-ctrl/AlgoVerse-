"""High-speed native server-side scaling benchmarks up to n = 100,000."""

from __future__ import annotations

import random
import time
from typing import Any, Literal

DistributionType = Literal["random", "presorted", "reverse", "nearly_sorted"]

DEFAULT_BENCHMARK_SIZES = [1000, 5000, 10000, 25000, 50000, 100000]
QUADRATIC_NATIVE_CUTOFF = 4000
_CALIBRATION_ANCHOR_N = 1500
_SMALL_RUN_CUTOFF = 16


def _generate_input(n: int, distribution: DistributionType) -> list[int]:
    if distribution == "presorted":
        return list(range(n))
    if distribution == "reverse":
        return list(range(n, 0, -1))

    rng = random.Random(42 + n)
    if distribution == "nearly_sorted":
        arr = list(range(n))
        swaps = max(1, n // 20)
        randrange = rng.randrange
        for _ in range(swaps):
            idx = randrange(n - 1)
            arr[idx], arr[idx + 1] = arr[idx + 1], arr[idx]
        return arr

    getrandbits = rng.getrandbits
    return [getrandbits(20) for _ in range(n)]


def _quicksort_iterative(arr: list[int], use_median3: bool) -> int:
    n = len(arr)
    if n <= 1:
        return 0

    ops = 0
    stack: list[tuple[int, int]] = [(0, n - 1)]
    pop = stack.pop
    append = stack.append

    while stack:
        lo, hi = pop()
        if lo >= hi:
            continue

        if use_median3 and hi - lo < _SMALL_RUN_CUTOFF:
            for i in range(lo + 1, hi + 1):
                key = arr[i]
                j = i - 1
                while j >= lo and arr[j] > key:
                    arr[j + 1] = arr[j]
                    j -= 1
                arr[j + 1] = key
                shifts = i - 1 - j
                ops += (shifts << 1) + (1 if j >= lo else 0)
            continue

        if use_median3 and hi - lo >= 2:
            mid = (lo + hi) >> 1
            a, b, c = arr[lo], arr[mid], arr[hi]
            ops += 3
            if a > b:
                arr[lo], arr[mid] = b, a
                a, b = b, a
                ops += 1
            if a > c:
                arr[lo], arr[hi] = c, a
                a, c = c, a
                ops += 1
            if b > c:
                arr[mid], arr[hi] = c, b
                b, c = c, b
                ops += 1
            pivot = b
        else:
            pivot = arr[lo]

        i = lo - 1
        j = hi + 1
        while True:
            start_i = i + 1
            i = start_i
            while arr[i] < pivot:
                i += 1

            start_j = j - 1
            j = start_j
            while arr[j] > pivot:
                j -= 1

            ops += (i - start_i) + (start_j - j) + 2

            if i >= j:
                split = j
                break

            arr[i], arr[j] = arr[j], arr[i]
            ops += 1

        # Push larger segment first so stack depth remains O(log n)
        if split - lo > hi - (split + 1):
            if lo < split:
                append((lo, split))
            if split + 1 < hi:
                append((split + 1, hi))
        else:
            if split + 1 < hi:
                append((split + 1, hi))
            if lo < split:
                append((lo, split))

    return ops


def _heapsort_native(arr: list[int]) -> int:
    n = len(arr)
    if n <= 1:
        return 0

    ops = 0

    # Phase 1: BUILD-MAX-HEAP in O(n)
    for start in range((n >> 1) - 1, -1, -1):
        root = start
        val = arr[root]
        while True:
            child = (root << 1) + 1
            right = child + 1
            if right < n:
                if arr[right] > arr[child]:
                    child = right
                if arr[child] > val:
                    arr[root] = arr[child]
                    root = child
                    ops += 3
                    continue
                ops += 2
                break
            if child < n:
                ops += 1
                if arr[child] > val:
                    arr[root] = arr[child]
                    root = child
                    ops += 1
            break
        arr[root] = val

    # Phase 2: Extract max with Floyd's bottom-up sift-down
    for end in range(n - 1, 0, -1):
        val = arr[end]
        arr[end] = arr[0]
        ops += 1
        root = 0
        while True:
            right = (root << 1) + 2
            if right < end:
                child = right - 1
                if arr[right] > arr[child]:
                    child = right
                arr[root] = arr[child]
                root = child
                ops += 2
            else:
                child = right - 1
                if child < end:
                    arr[root] = arr[child]
                    root = child
                    ops += 1
                break

        while root > 0:
            parent = (root - 1) >> 1
            ops += 1
            if arr[parent] < val:
                arr[root] = arr[parent]
                root = parent
                ops += 1
            else:
                break
        arr[root] = val

    return ops


def _mergesort_native(arr: list[int]) -> int:
    n = len(arr)
    if n <= 1:
        return 0

    ops = 0
    run = _SMALL_RUN_CUTOFF

    # Sort small base blocks in-place before bottom-up merge passes
    for start in range(0, n, run):
        end = start + run
        if end > n:
            end = n
        for i in range(start + 1, end):
            key = arr[i]
            j = i - 1
            while j >= start and arr[j] > key:
                arr[j + 1] = arr[j]
                j -= 1
            arr[j + 1] = key
            shifts = i - 1 - j
            ops += (shifts << 1) + (1 if j >= start else 0)

    aux = [0] * n
    width = run
    src = arr
    dst = aux

    while width < n:
        step = width << 1
        for lo in range(0, n, step):
            mid = lo + width
            if mid >= n:
                dst[lo:n] = src[lo:n]
                ops += n - lo
                continue
            hi = lo + step
            if hi > n:
                hi = n

            i = lo
            j = mid
            k = lo
            comp_start = k
            while i < mid and j < hi:
                if src[i] <= src[j]:
                    dst[k] = src[i]
                    i += 1
                else:
                    dst[k] = src[j]
                    j += 1
                k += 1

            comparisons = k - comp_start
            if i < mid:
                rem = mid - i
                dst[k : k + rem] = src[i:mid]
            elif j < hi:
                rem = hi - j
                dst[k : k + rem] = src[j:hi]

            ops += comparisons + (hi - lo)

        src, dst = dst, src
        width = step

    if src is not arr:
        arr[:] = src

    return ops


def _insertionsort_native(arr: list[int]) -> int:
    n = len(arr)
    if n <= 1:
        return 0

    ops = 0
    for i in range(1, n):
        key = arr[i]
        j = i - 1
        while j >= 0 and arr[j] > key:
            arr[j + 1] = arr[j]
            j -= 1
        arr[j + 1] = key
        shifts = i - 1 - j
        ops += (shifts << 1) + (1 if j >= 0 else 0)

    return ops


def _measure_algorithm(fn: Any, data: list[int]) -> tuple[float, int]:
    work = data.copy()
    t0 = time.perf_counter()
    ops = fn(work)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return round(elapsed_ms, 4), int(ops)


def run_scaling_benchmark(
    distribution: DistributionType = "random",
    sizes: list[int] | None = None,
) -> list[dict[str, Any]]:
    """Run scaling benchmarks across all 4 algorithms for the requested sizes."""
    target_sizes = list(sizes) if sizes is not None else list(DEFAULT_BENCHMARK_SIZES)

    qs_is_quadratic = distribution in ("presorted", "reverse")
    ins_is_quadratic = distribution in ("random", "reverse")

    qs_anchor: tuple[int, float, int] | None = None
    ins_anchor: tuple[int, float, int] | None = None

    points: list[dict[str, Any]] = []

    for n in target_sizes:
        base = _generate_input(n, distribution)
        extrapolated_algos: list[str] = []

        # 1. QuickSort (iterative; median-of-3 on random/nearly_sorted, leftmost on presorted/reverse)
        if qs_is_quadratic and n > QUADRATIC_NATIVE_CUTOFF:
            if qs_anchor is None:
                anchor_data = _generate_input(_CALIBRATION_ANCHOR_N, distribution)
                anchor_ms, anchor_ops = _measure_algorithm(
                    lambda a: _quicksort_iterative(a, use_median3=False),
                    anchor_data,
                )
                qs_anchor = (_CALIBRATION_ANCHOR_N, anchor_ms, anchor_ops)
            an, a_ms, a_ops = qs_anchor
            scale = (n / an) ** 2
            qs_ms = round(max(0.001, a_ms * scale), 4)
            qs_ops = int(round(a_ops * scale))
            extrapolated_algos.append("quicksort")
        else:
            qs_ms, qs_ops = _measure_algorithm(
                lambda a: _quicksort_iterative(a, use_median3=not qs_is_quadratic),
                base,
            )
            if qs_is_quadratic:
                qs_anchor = (n, qs_ms, qs_ops)

        # 2. HeapSort (always O(n log n), runs natively to 100k)
        hs_ms, hs_ops = _measure_algorithm(_heapsort_native, base)

        # 3. MergeSort (always O(n log n), runs natively to 100k)
        ms_ms, ms_ops = _measure_algorithm(_mergesort_native, base)

        # 4. Insertion Sort (O(n) on presorted/nearly_sorted; O(n^2) on random/reverse)
        if ins_is_quadratic and n > QUADRATIC_NATIVE_CUTOFF:
            if ins_anchor is None:
                anchor_data = _generate_input(_CALIBRATION_ANCHOR_N, distribution)
                anchor_ms, anchor_ops = _measure_algorithm(_insertionsort_native, anchor_data)
                ins_anchor = (_CALIBRATION_ANCHOR_N, anchor_ms, anchor_ops)
            an, a_ms, a_ops = ins_anchor
            scale = (n / an) ** 2
            ins_ms = round(max(0.001, a_ms * scale), 4)
            ins_ops = int(round(a_ops * scale))
            extrapolated_algos.append("insertion-sort")
        else:
            ins_ms, ins_ops = _measure_algorithm(_insertionsort_native, base)
            if ins_is_quadratic:
                ins_anchor = (n, ins_ms, ins_ops)

        is_extrapolated = bool(extrapolated_algos)
        notes = (
            f"Extrapolated O(n^2) c*n^2 above n={QUADRATIC_NATIVE_CUTOFF} for: "
            + ", ".join(extrapolated_algos)
            if is_extrapolated
            else "All algorithms measured natively"
        )

        points.append(
            {
                "n": n,
                "quicksort_ms": qs_ms,
                "heapsort_ms": hs_ms,
                "mergesort_ms": ms_ms,
                "insertionsort_ms": ins_ms,
                "quicksort_ops": qs_ops,
                "heapsort_ops": hs_ops,
                "mergesort_ops": ms_ops,
                "insertionsort_ops": ins_ops,
                "extrapolated_quadratic": is_extrapolated,
                "notes": notes,
            }
        )

    return points
