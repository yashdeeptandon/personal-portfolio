// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useAutosave } from "@/components/admin/blog/useAutosave";
import { ApiError } from "@/lib/blog/admin-api";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useAutosave", () => {
  it("debounces and merges patches into one save", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave<{ title?: string; subtitle?: string }>({ delay: 1000, save }));

    act(() => result.current.queue({ title: "A" }));
    act(() => result.current.queue({ title: "AB" }));
    act(() => result.current.queue({ subtitle: "S" }));
    expect(result.current.status).toBe("dirty");
    expect(save).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1000);
      await Promise.resolve();
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toEqual({ title: "AB", subtitle: "S" });
    await act(async () => {});
    expect(result.current.status).toBe("saved");
    expect(result.current.hasPending).toBe(false);
  });

  it("re-queues the patch and retries after a failure", async () => {
    const save = vi.fn().mockRejectedValueOnce(new ApiError("boom", 500)).mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave<{ title?: string }>({ delay: 100, save }));
    act(() => result.current.queue({ title: "A" }));
    await act(async () => {
      vi.advanceTimersByTime(100);
      await Promise.resolve();
    });
    await act(async () => {});
    expect(result.current.status).toBe("error");
    expect(result.current.hasPending).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(2000);
      await Promise.resolve();
    });
    await act(async () => {});
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("saved");
  });

  it("surfaces conflicts and stops retrying", async () => {
    const onConflict = vi.fn();
    const save = vi.fn().mockRejectedValue(new ApiError("conflict", 409));
    const { result } = renderHook(() => useAutosave<{ title?: string }>({ delay: 50, save, onConflict }));
    act(() => result.current.queue({ title: "A" }));
    await act(async () => {
      vi.advanceTimersByTime(50);
      await Promise.resolve();
    });
    await act(async () => {});
    expect(result.current.status).toBe("conflict");
    expect(onConflict).toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("flush() saves immediately", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave<{ title?: string }>({ delay: 5000, save }));
    act(() => result.current.queue({ title: "now" }));
    let ok = false;
    await act(async () => {
      ok = await result.current.flush();
    });
    expect(ok).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
