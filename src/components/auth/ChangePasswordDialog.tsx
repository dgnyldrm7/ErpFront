"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Dialog } from "primereact/dialog";
import { Password } from "primereact/password";
import { Button } from "primereact/button";
import { FormField } from "@/components/shared/FormField";
import { changePasswordApi } from "@/features/auth/api";
import { extractApiError, mapValidationErrors } from "@/lib/errors";
import { changePasswordSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";

export interface ChangePasswordDialogProps {
  visible: boolean;
  onHide: () => void;
}

export function ChangePasswordDialog({
  visible,
  onHide,
}: ChangePasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const resetAndClose = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setErrors({});
    onHide();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateWithZod(changePasswordSchema, {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await changePasswordApi({
        currentPassword: validation.data.currentPassword,
        newPassword: validation.data.newPassword,
      });
      showGlobalToast({
        severity: "success",
        summary: "Şifre Güncellendi",
        detail: "Şifreniz başarıyla değiştirildi.",
        life: 3000,
      });
      resetAndClose();
    } catch (error) {
      const apiErr = extractApiError(error);
      const mapped = mapValidationErrors(apiErr);
      if (Object.keys(mapped).length > 0) {
        setErrors(mapped);
      } else {
        setErrors({ form: apiErr.detail });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      header="Şifre Değiştir"
      visible={visible}
      onHide={resetAndClose}
      draggable={false}
      dismissableMask
      className="w-[92vw] max-w-md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 pt-1">
        {errors.form ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            <i className="pi pi-exclamation-circle mt-0.5 shrink-0 text-xs" />
            <span>{errors.form}</span>
          </div>
        ) : null}

        <FormField
          label="Mevcut Şifre"
          htmlFor="cp-current"
          required
          error={errors.currentPassword}
        >
          <Password
            inputId="cp-current"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            toggleMask
            feedback={false}
            autoComplete="current-password"
            className="erp-password-full w-full"
            inputClassName="w-full"
          />
        </FormField>

        <FormField
          label="Yeni Şifre"
          htmlFor="cp-new"
          required
          hint="En az 8 karakter ve en az 1 rakam içermelidir."
          error={errors.newPassword}
        >
          <Password
            inputId="cp-new"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            toggleMask
            feedback={false}
            autoComplete="new-password"
            className="erp-password-full w-full"
            inputClassName="w-full"
          />
        </FormField>

        <FormField
          label="Yeni Şifre Tekrar"
          htmlFor="cp-confirm"
          required
          error={errors.confirmPassword}
        >
          <Password
            inputId="cp-confirm"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            toggleMask
            feedback={false}
            autoComplete="new-password"
            className="erp-password-full w-full"
            inputClassName="w-full"
          />
        </FormField>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button
            type="button"
            label="İptal"
            severity="secondary"
            outlined
            size="small"
            onClick={resetAndClose}
            disabled={submitting}
          />
          <Button
            type="submit"
            label="Şifreyi Güncelle"
            icon="pi pi-check"
            size="small"
            loading={submitting}
          />
        </div>
      </form>
    </Dialog>
  );
}

