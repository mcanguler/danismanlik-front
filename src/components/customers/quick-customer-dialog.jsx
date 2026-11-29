"use client";

import { useState } from "react";
import { LoaderCircle, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PhoneInput, normalizePhoneToE164 } from "@/components/phone-input";
import { ApiError } from "@/lib/api";
import { ADDRESS_TYPES, normalizeCustomer, useCreateCustomer } from "@/lib/customers";

/**
 * Müşteri girişi gerekmeden yönetici tarafından oluşturulacak hesap için
 * güçlü, rastgele bir şifre üretir. Müşteri "Şifremi Unuttum" ile (SMS)
 * kendi şifresini belirler.
 */
function generatePassword() {
  const sets = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    "!@#$%*?-_",
  ];
  const all = sets.join("");
  const random = new Uint32Array(20);
  crypto.getRandomValues(random);
  const chars = Array.from(random, (value, index) => {
    const source = index < sets.length ? sets[index] : all;
    return source[value % source.length];
  });
  return chars.sort(() => (crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 1 : -1)).join("");
}

const EMPTY = {
  first_name: "",
  last_name: "",
  phone: "",
  email: "",
  city: "",
  district: "",
  address: "",
};

/**
 * Yönetici: sipariş oluştururken hızlı müşteri ekleme. Ad, soyad ve telefon
 * zorunlu; e-posta ve teslimat adresi isteğe bağlı. Oluşan müşteri
 * `onCreated(customer)` ile döner.
 */
export function QuickCustomerDialog({ open, onOpenChange, onCreated, initialName = "" }) {
  const create = useCreateCustomer();
  const [values, setValues] = useState(() => {
    const [first = "", ...rest] = initialName.trim().split(/\s+/);
    return { ...EMPTY, first_name: first, last_name: rest.join(" ") };
  });
  const [withAddress, setWithAddress] = useState(false);
  const [errors, setErrors] = useState({});

  const set = (field) => (event) =>
    setValues((current) => ({
      ...current,
      [field]: typeof event === "string" ? event : event.target.value,
    }));

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!values.first_name.trim()) nextErrors.first_name = "Ad zorunludur";
    if (!values.last_name.trim()) nextErrors.last_name = "Soyad zorunludur";
    const phone = normalizePhoneToE164(values.phone);
    if (!/^\+\d{8,15}$/.test(phone)) nextErrors.phone = "Geçerli bir telefon girin";
    if (values.email.trim() && !/^\S+@\S+\.\S+$/.test(values.email.trim())) {
      nextErrors.email = "Geçerli bir e-posta girin";
    }
    if (withAddress && !values.address.trim()) {
      nextErrors.address = "Açık adres zorunludur";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const password = generatePassword();
    const payload = {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      phone,
      email: values.email.trim() || null,
      password,
      password_confirmation: password,
      ...(withAddress
        ? {
            addresses: [
              {
                address_type: ADDRESS_TYPES.BOTH,
                title: "Adres",
                first_name: values.first_name.trim(),
                last_name: values.last_name.trim(),
                phone,
                country: "Türkiye",
                city: values.city.trim() || null,
                district: values.district.trim() || null,
                address: values.address.trim(),
              },
            ],
          }
        : {}),
    };

    create.mutate(payload, {
      onSuccess: (response) => {
        const customer = normalizeCustomer(response?.data ?? response);
        onCreated?.(customer);
      },
      onError: (error) => {
        if (error instanceof ApiError && error.errors) {
          const fieldErrors = {};
          for (const [field, messages] of Object.entries(error.errors)) {
            const key = field.startsWith("addresses.") ? "address" : field;
            fieldErrors[key] = Array.isArray(messages) ? messages[0] : messages;
          }
          setErrors({ ...fieldErrors, root: error.message });
          return;
        }
        setErrors({ root: error?.message ?? "Müşteri oluşturulamadı" });
      },
    });
  };

  const fieldError = (field) =>
    errors[field] ? <p className="text-xs text-destructive">{errors[field]}</p> : null;

  return (
    <Dialog onOpenChange={(next) => !create.isPending && onOpenChange(next)} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Hızlı Müşteri Ekle</DialogTitle>
          <DialogDescription>
            Müşteri telefon numarasıyla giriş yapar; şifresini &quot;Şifremi
            Unuttum&quot; ile SMS üzerinden belirleyebilir.
          </DialogDescription>
        </DialogHeader>
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-2" noValidate onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quick_first_name">Ad *</Label>
            <Input
              aria-invalid={Boolean(errors.first_name)}
              autoFocus
              id="quick_first_name"
              onChange={set("first_name")}
              value={values.first_name}
            />
            {fieldError("first_name")}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quick_last_name">Soyad *</Label>
            <Input
              aria-invalid={Boolean(errors.last_name)}
              id="quick_last_name"
              onChange={set("last_name")}
              value={values.last_name}
            />
            {fieldError("last_name")}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="quick_phone">Telefon *</Label>
            <PhoneInput
              aria-invalid={Boolean(errors.phone)}
              id="quick_phone"
              onChange={set("phone")}
              value={values.phone}
            />
            {fieldError("phone")}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="quick_email">
              E-posta <span className="font-normal text-muted-foreground">(opsiyonel)</span>
            </Label>
            <Input
              aria-invalid={Boolean(errors.email)}
              id="quick_email"
              inputMode="email"
              onChange={set("email")}
              placeholder="Dijital ürün teslimi için önerilir"
              type="email"
              value={values.email}
            />
            {fieldError("email")}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm sm:col-span-2">
            <input
              checked={withAddress}
              className="size-4 accent-primary"
              onChange={(event) => setWithAddress(event.target.checked)}
              type="checkbox"
            />
            <MapPin className="size-4 text-muted-foreground" />
            Teslimat / fatura adresi de ekle
          </label>

          {withAddress && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="quick_city">İl</Label>
                <Input id="quick_city" onChange={set("city")} value={values.city} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="quick_district">İlçe</Label>
                <Input id="quick_district" onChange={set("district")} value={values.district} />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="quick_address">Açık Adres *</Label>
                <Textarea
                  aria-invalid={Boolean(errors.address)}
                  id="quick_address"
                  onChange={set("address")}
                  placeholder="Mahalle, sokak, no, daire..."
                  rows={2}
                  value={values.address}
                />
                {fieldError("address")}
              </div>
            </>
          )}

          {errors.root && (
            <p className="text-sm text-destructive sm:col-span-2">{errors.root}</p>
          )}

          <DialogFooter className="sm:col-span-2">
            <Button
              className="h-10"
              disabled={create.isPending}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              İptal
            </Button>
            <Button className="h-10" disabled={create.isPending} type="submit">
              {create.isPending && <LoaderCircle className="size-4 animate-spin" />}
              {create.isPending ? "Ekleniyor..." : "Müşteriyi Ekle"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
