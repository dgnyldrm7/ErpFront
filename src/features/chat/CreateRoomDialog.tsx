"use client";

import { useState } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { FormField } from "@/components/shared/FormField";
import { extractChatErrorMessage } from "@/lib/chatClient";
import { CHAT_ROOM_TYPE_OPTIONS, SYSTEM_ROLE_OPTIONS } from "@/lib/constants";
import type {
  ChatRoomDto,
  ChatRoomType,
  CreateChatRoomRequest,
  SystemRole,
} from "@/types/chat";

export interface CreateRoomDialogProps {
  visible: boolean;
  onHide: () => void;
  onCreate: (request: CreateChatRoomRequest) => Promise<ChatRoomDto>;
}

function normalizeSlug(input: string): string {
  return input
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function CreateRoomDialog({
  visible,
  onHide,
  onCreate,
}: CreateRoomDialogProps) {
  const [roomKey, setRoomKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [roomType, setRoomType] = useState<ChatRoomType>("RoleBased");
  const [requiredRole, setRequiredRole] = useState<SystemRole>("ExportSpecialist");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setRoomKey("");
    setName("");
    setDescription("");
    setRoomType("RoleBased");
    setRequiredRole("ExportSpecialist");
    setErrorMsg(null);
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onHide();
  };

  const handleSubmit = async () => {
    const cleanKey = normalizeSlug(roomKey);
    const cleanName = name.trim();

    if (!cleanKey || !cleanName) {
      setErrorMsg("Oda anahtarı ve oda adı zorunludur.");
      return;
    }
    if (roomType === "RoleBased" && !requiredRole) {
      setErrorMsg("Rol bazlı oda için yetkili rol seçilmelidir.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onCreate({
        roomKey: cleanKey,
        name: cleanName,
        description: description.trim() || null,
        roomType,
        requiredRole: roomType === "RoleBased" ? requiredRole : null,
      });
      resetForm();
      onHide();
    } catch (error) {
      setErrorMsg(extractChatErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      header="Yeni Sohbet Odası Oluştur"
      visible={visible}
      onHide={handleClose}
      draggable={false}
      className="w-[92vw] max-w-md"
    >
      <div className="space-y-4 pt-1">
        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            <i className="pi pi-exclamation-circle mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <FormField
          label="Oda Adı"
          htmlFor="chat-room-name"
          required
          hint="En fazla 150 karakter"
        >
          <InputText
            id="chat-room-name"
            value={name}
            onChange={(e) => {
              const nextName = e.target.value;
              setName(nextName);
              if (!roomKey) {
                setRoomKey(normalizeSlug(nextName));
              }
            }}
            maxLength={150}
            placeholder="Örn: Lojistik Operasyon"
            className="w-full"
          />
        </FormField>

        <FormField
          label="Oda Anahtarı (Slug)"
          htmlFor="chat-room-key"
          required
          hint={
            roomKey
              ? `Kaydedilecek anahtar: ${normalizeSlug(roomKey) || "-"}`
              : "Küçük harf, rakam ve tire kullanın"
          }
        >
          <InputText
            id="chat-room-key"
            value={roomKey}
            onChange={(e) => setRoomKey(e.target.value)}
            placeholder="logistics-ops"
            className="w-full font-mono text-sm"
          />
        </FormField>

        <FormField label="Oda Türü" htmlFor="chat-room-type" required>
          <Dropdown
            inputId="chat-room-type"
            value={roomType}
            options={CHAT_ROOM_TYPE_OPTIONS}
            onChange={(e) => setRoomType(e.value as ChatRoomType)}
            className="w-full"
          />
        </FormField>

        {roomType === "RoleBased" ? (
          <FormField
            label="Gerekli Rol"
            htmlFor="chat-room-role"
            required
            hint="Admin rolü tüm odalara otomatik erişebilir."
          >
            <Dropdown
              inputId="chat-room-role"
              value={requiredRole}
              options={SYSTEM_ROLE_OPTIONS}
              onChange={(e) => setRequiredRole(e.value as SystemRole)}
              className="w-full"
            />
          </FormField>
        ) : null}

        <FormField label="Açıklama (Opsiyonel)" htmlFor="chat-room-desc">
          <InputTextarea
            id="chat-room-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={2}
            autoResize
            placeholder="Oda kullanım amacını kısaca yazın..."
            className="w-full"
          />
        </FormField>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button
            type="button"
            label="İptal"
            severity="secondary"
            outlined
            size="small"
            disabled={submitting}
            onClick={handleClose}
          />
          <Button
            type="button"
            label="Oda Oluştur"
            icon="pi pi-plus"
            size="small"
            loading={submitting}
            onClick={() => void handleSubmit()}
          />
        </div>
      </div>
    </Dialog>
  );
}

