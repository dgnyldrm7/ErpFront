"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { InputText } from "primereact/inputtext";
import { Password } from "primereact/password";
import { Checkbox } from "primereact/checkbox";
import { Button } from "primereact/button";
import { useAuth } from "@/features/auth/AuthContext";
import { BRAND_LOGO_URL, BRAND_NAME } from "@/lib/constants";
import { getDiscoveryUrl } from "@/lib/endpoints";
import { extractApiError, mapValidationErrors } from "@/lib/errors";
import { clearFieldError, loginSchema, validateFieldWithZod, validateWithZod } from "@/lib/zod";

interface FeatureItem {
  icon: string;
  title: string;
  description: string;
}

const FEATURES: FeatureItem[] = [
  {
    icon: "pi pi-th-large",
    title: "Modüler Mimari",
    description: "İhtiyaca göre genişleyen bağımsız kurumsal ERP modülleri.",
  },
  {
    icon: "pi pi-search",
    title: "Tek Noktadan Erişim",
    description: "Modüller arası hızlı geçiş ve Ctrl + K klavye araması.",
  },
  {
    icon: "pi pi-table",
    title: "Uçtan Uca İhracat & Finans",
    description: "Kanban, evrak üretimi, İBKB/DAB ve rol bazlı yetkilendirme.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    isBootstrapping,
    manifestError,
    retryManifest,
    login,
  } = useAuth();

  const [userNameOrEmail, setUserNameOrEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isConnectionError, setIsConnectionError] = useState<boolean>(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isBootstrapping && isAuthenticated) {
      router.replace("/modules");
    }
  }, [isAuthenticated, isBootstrapping, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setIsConnectionError(false);

    const validation = validateWithZod(loginSchema, {
      userNameOrEmail,
      password,
    });
    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login(validation.data, rememberMe);
      router.replace("/modules");
    } catch (error) {
      const apiErr = extractApiError(error);
      setIsConnectionError(apiErr.status === 0 || apiErr.status >= 502);
      setFormError(apiErr.detail);
      if (apiErr.errors && Object.keys(apiErr.errors).length > 0) {
        setFieldErrors(mapValidationErrors(apiErr));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
      {/* Sol Kurumsal Marka Paneli */}
      <aside className="erp-login-pattern relative hidden overflow-hidden bg-slate-900 p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <Image
            src={BRAND_LOGO_URL}
            alt={BRAND_NAME}
            width={280}
            height={280}
            unoptimized
            loading="eager"
            className="h-32 w-auto object-contain drop-shadow-[0_0_18px_rgba(255,255,255,0.32)]"
          />
        </div>

        <div className="relative z-10 my-10 space-y-6">
          <div className="space-y-3">
            <h1 className="m-0 text-3xl font-semibold leading-tight tracking-tight text-white">
              Tüm kurumsal operasyonlarınız tek bir çalışma alanında.
            </h1>
            <p className="m-0 max-w-md text-sm leading-relaxed text-slate-300">
              İhracat siparişleri, Kanban takibi, otomatik evrak üretimi,
              İBKB/DAB ve yetki yönetimini güvenli bir panelden yönetin.
            </p>
          </div>

          <ul className="m-0 list-none space-y-4 p-0 pt-2">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/15 text-blue-300">
                  <i className={`${feature.icon} text-sm`} />
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-sm font-medium text-white">
                    {feature.title}
                  </p>
                  <p className="m-0 mt-0.5 text-xs leading-relaxed text-slate-400">
                    {feature.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-slate-800 pt-5 text-xs text-slate-500">
          <span>© 2026 {BRAND_NAME}</span>
          <span>v1.0 · Modüler ERP</span>
        </div>
      </aside>

      {/* Sağ Giriş Formu Paneli */}
      <main className="flex min-h-screen flex-col justify-between bg-slate-50 px-5 py-8 sm:px-8 lg:col-span-7 lg:px-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:invisible">
            <Image
              src={BRAND_LOGO_URL}
              alt={BRAND_NAME}
              width={160}
              height={160}
              unoptimized
              loading="eager"
              className="h-16 w-auto object-contain"
            />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
            <i className="pi pi-globe text-[11px] text-slate-400" />
            Türkçe (TR)
          </span>
        </div>

        <div className="mx-auto my-8 w-full max-w-[440px] rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
              Hesabınıza Giriş Yapın
            </h2>
            <p className="m-0 mt-1.5 text-sm text-slate-500">
              Devam etmek için kullanıcı adınızı veya e-posta adresinizi girin.
            </p>
          </div>

          {manifestError ? (
            <div
              role="alert"
              className="mb-4 space-y-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs text-red-900"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
                  <i className="pi pi-server text-xs" />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="m-0 font-semibold text-red-900">
                    ERP Sunucusuna Ulaşılamıyor
                  </p>
                  <p className="m-0 text-[11px] leading-relaxed text-red-800/90">
                    Backend API servisinin çalıştığından ve ağ/SSL ayarlarının
                    doğru olduğundan emin olun.
                  </p>
                  <p className="m-0 break-all rounded bg-white/80 px-2 py-1 font-mono text-[10px] text-slate-600 border border-red-100">
                    {getDiscoveryUrl()}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  label="Bağlantıyı Tekrar Dene"
                  icon="pi pi-refresh"
                  size="small"
                  severity="danger"
                  outlined
                  loading={isBootstrapping}
                  onClick={() => void retryManifest()}
                />
                {getDiscoveryUrl().startsWith("https://localhost") ? (
                  <a
                    href={getDiscoveryUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-800 hover:underline"
                  >
                    <i className="pi pi-external-link text-[10px]" />
                    <span>API Adresini Yeni Sekmede Aç</span>
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4"
            noValidate
          >
            {formError ? (
              <div
                role="alert"
                className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                  isConnectionError
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                <i
                  className={`pi mt-0.5 shrink-0 text-xs ${
                    isConnectionError ? "pi-wifi" : "pi-exclamation-circle"
                  }`}
                />
                <div className="min-w-0">
                  {isConnectionError ? (
                    <span className="block font-semibold">
                      Sunucu Bağlantı Sorunu
                    </span>
                  ) : null}
                  <span>{formError}</span>
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-username"
                className="text-xs font-medium text-slate-700"
              >
                Kullanıcı Adı veya E-posta
              </label>
              <div className="relative">
                <i className="pi pi-user pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                <InputText
                  id="login-username"
                  type="text"
                  value={userNameOrEmail}
                  onChange={(event) => {
                    const nextVal = event.target.value;
                    setUserNameOrEmail(nextVal);
                    if (formError) setFormError(null);
                    if (fieldErrors.userNameOrEmail) {
                      const msg = validateFieldWithZod(
                        loginSchema,
                        { userNameOrEmail: nextVal, password },
                        "userNameOrEmail",
                      );
                      setFieldErrors((p) => {
                        const c = clearFieldError(p, "userNameOrEmail");
                        return msg ? { ...c, userNameOrEmail: msg } : c;
                      });
                    }
                  }}
                  onBlur={() => {
                    const msg = validateFieldWithZod(
                      loginSchema,
                      { userNameOrEmail, password },
                      "userNameOrEmail",
                    );
                    if (msg) setFieldErrors((p) => ({ ...p, userNameOrEmail: msg }));
                  }}
                  placeholder="admin veya ad.soyad@firma.com"
                  autoComplete="username"
                  className={`w-full pl-9 ${fieldErrors.userNameOrEmail ? "p-invalid" : ""}`}
                />
              </div>
              {fieldErrors.userNameOrEmail ? (
                <small
                  role="alert"
                  className="flex items-start gap-1 text-[11px] font-medium text-red-600"
                >
                  <i className="pi pi-exclamation-circle mt-0.5 shrink-0 text-[10px]" />
                  <span>{fieldErrors.userNameOrEmail}</span>
                </small>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-password"
                className="text-xs font-medium text-slate-700"
              >
                Şifre
              </label>
              <Password
                inputId="login-password"
                value={password}
                onChange={(event) => {
                  const nextVal = event.target.value;
                  setPassword(nextVal);
                  if (formError) setFormError(null);
                  if (fieldErrors.password) {
                    const msg = validateFieldWithZod(
                      loginSchema,
                      { userNameOrEmail, password: nextVal },
                      "password",
                    );
                    setFieldErrors((p) => {
                      const c = clearFieldError(p, "password");
                      return msg ? { ...c, password: msg } : c;
                    });
                  }
                }}
                onBlur={() => {
                  const msg = validateFieldWithZod(
                    loginSchema,
                    { userNameOrEmail, password },
                    "password",
                  );
                  if (msg) setFieldErrors((p) => ({ ...p, password: msg }));
                }}
                placeholder="Şifrenizi girin"
                toggleMask
                feedback={false}
                autoComplete="current-password"
                className="erp-password-full w-full"
                inputClassName={`w-full ${fieldErrors.password ? "p-invalid" : ""}`}
              />
              {fieldErrors.password ? (
                <small
                  role="alert"
                  className="flex items-start gap-1 text-[11px] font-medium text-red-600"
                >
                  <i className="pi pi-exclamation-circle mt-0.5 shrink-0 text-[10px]" />
                  <span>{fieldErrors.password}</span>
                </small>
              ) : null}
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label
                htmlFor="login-remember"
                className="flex cursor-pointer items-center gap-2 text-xs text-slate-600"
              >
                <Checkbox
                  inputId="login-remember"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(Boolean(event.checked))}
                />
                <span>Oturumu açık tut</span>
              </label>
            </div>

            <Button
              type="submit"
              label="Giriş Yap"
              icon="pi pi-sign-in"
              loading={submitting}
              disabled={isBootstrapping}
              className="mt-1 w-full justify-center"
            />
          </form>
        </div>

        <p className="m-0 text-center text-[11px] text-slate-400 lg:invisible">
          © 2026 {BRAND_NAME} · v1.0
        </p>
      </main>
    </div>
  );
}
