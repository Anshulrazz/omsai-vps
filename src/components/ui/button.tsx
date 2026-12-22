import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-heading text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-royal-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-navy-800 text-white shadow-sm hover:bg-navy-700 hover:shadow-lift",
        accent: "bg-saffron-500 text-navy-950 shadow-glow hover:bg-saffron-400 hover:-translate-y-0.5",
        royal: "bg-royal-600 text-white shadow-sm hover:bg-royal-700",
        outline: "border border-navy-200 bg-white text-navy-800 hover:border-navy-300 hover:bg-navy-50",
        ghost: "text-navy-800 hover:bg-navy-50",
        light: "bg-white text-navy-800 shadow-sm hover:bg-navy-50",
        "outline-light": "border border-white/30 bg-white/5 text-white backdrop-blur hover:bg-white/15",
        destructive: "bg-destructive text-white hover:bg-red-700",
        link: "h-auto p-0 text-royal-600 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3.5 text-[13px]",
        default: "h-11 px-5",
        lg: "h-12 px-6 text-[15px]",
        icon: "size-10",
        "icon-sm": "size-8 rounded-lg",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
