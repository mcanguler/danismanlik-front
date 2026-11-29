"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

// Yazılan şifreyi göster/gizle düğmesi olan şifre alanı.
// `as` ile alttaki input bileşeni seçilir (varsayılan yerel <input>, yönetim
// panelinde ui/Input). Diğer tüm prop'lar (ref, register, value…) input'a geçer.
export function PasswordInput({
  as: Component = "input",
  className,
  toggleClassName,
  disabled,
  ...props
}) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Component
        {...props}
        className={cn(className, "pr-11")}
        disabled={disabled}
        type={visible ? "text" : "password"}
      />
      <button
        aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"}
        aria-pressed={visible}
        className={cn(
          "absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
          toggleClassName
        )}
        disabled={disabled}
        onClick={() => setVisible((current) => !current)}
        type="button"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}
