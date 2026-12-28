"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "group/switch relative inline-flex shrink-0 cursor-pointer touch-manipulation items-center rounded-full bg-(--bb-switch-off) p-0.5 transition-[background-color,box-shadow] after:absolute after:-inset-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bb-accent data-[size=default]:h-6 data-[size=default]:w-11 data-[size=sm]:h-5 data-[size=sm]:w-9 data-checked:bg-bb-accent hover:enabled:ring-2 hover:enabled:ring-bb-muted/30 data-checked:hover:enabled:bg-bb-accent-hover data-checked:hover:enabled:ring-bb-accent/25 data-disabled:cursor-not-allowed data-disabled:opacity-50 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block rounded-full bg-white shadow-sm transition-transform group-data-[size=default]/switch:size-5 group-data-[size=sm]/switch:size-4 data-checked:translate-x-full rtl:data-checked:-translate-x-full motion-reduce:transition-none"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
