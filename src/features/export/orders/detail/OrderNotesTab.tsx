"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { InputTextarea } from "primereact/inputtextarea";
import { createOrderNote, deleteOrderNote } from "@/features/export/orders/api";
import { showApiErrorToast } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type { ExportOrderDetailDto } from "@/types/api";

export function OrderNotesTab({
  order,
  canEdit,
}: {
  order: ExportOrderDetailDto;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["export", "orders", order.id],
    });
    void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
  };

  const addMutation = useMutation({
    mutationFn: () =>
      createOrderNote(order.id, { content: content.trim(), isPinned }),
    onSuccess: () => {
      setContent("");
      setIsPinned(false);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Not Eklendi",
        detail: "Sipariş notu kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const deleteMutation = useMutation({
    mutationFn: (noteId: string) => deleteOrderNote(order.id, noteId),
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Not kaldırıldı.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const sortedNotes = [...order.orderNotes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="space-y-5">
      {canEdit ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <InputTextarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            autoResize
            placeholder="Siparişe dair operasyonel not ekleyin..."
            className="w-full"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
              <Checkbox
                checked={isPinned}
                onChange={(e) => setIsPinned(Boolean(e.checked))}
              />
              <span>Üstte sabitle</span>
            </label>
            <Button
              type="button"
              label="Not Ekle"
              icon="pi pi-plus"
              size="small"
              disabled={!content.trim()}
              loading={addMutation.isPending}
              onClick={() => addMutation.mutate()}
            />
          </div>
        </div>
      ) : null}

      {sortedNotes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
          Bu siparişe ait not bulunmuyor.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedNotes.map((note) => (
            <div
              key={note.id}
              className={`rounded-xl border p-4 ${
                note.isPinned
                  ? "border-amber-200 bg-amber-50/40"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    {note.isPinned ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                        <i className="pi pi-bookmark-fill text-[9px]" />
                        Sabit
                      </span>
                    ) : null}
                    <span className="font-medium text-slate-700">
                      {note.createdBy || "Sistem"}
                    </span>
                    <span>·</span>
                    <span>{formatDateTime(note.createdAt)}</span>
                  </div>
                  <p className="m-0 whitespace-pre-wrap text-sm text-slate-800">
                    {note.content}
                  </p>
                </div>
                {canEdit ? (
                  <Button
                    type="button"
                    icon="pi pi-trash"
                    text
                    rounded
                    severity="danger"
                    size="small"
                    onClick={() =>
                      confirmDialog({
                        header: "Notu Sil",
                        message: "Bu notu silmek istediğinize emin misiniz?",
                        acceptLabel: "Sil",
                        rejectLabel: "Vazgeç",
                        acceptClassName: "p-button-danger",
                        accept: () => deleteMutation.mutate(note.id),
                      })
                    }
                  />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

