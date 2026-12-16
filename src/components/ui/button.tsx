import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4DA4] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#0E4DA4] text-white shadow-[0_1px_2px_rgba(11,26,51,0.12)] hover:bg-[#0A3C82] active:bg-[#0A3C82]",
        ink:
          "bg-[var(--ink-950)] text-white shadow-[0_1px_2px_rgba(11,26,51,0.12)] hover:bg-[var(--ink-800)] active:bg-[var(--navy-950)]",
        destructive:
          "bg-[#B91C1C] text-white shadow-xs hover:bg-[#991B1B]",
        outline:
          "border border-[#C5D2E6] bg-white text-[#0B1A33] shadow-[0_1px_2px_rgba(11,26,51,0.03)] hover:border-[#9FB4D1] hover:bg-[#EEF3FA]",
        secondary:
          "bg-[#EEF3FA] text-[#0B1A33] hover:bg-[#DCE4F0]",
        ghost:
          "text-[#4E617D] hover:bg-[#EEF3FA] hover:text-[#0B1A33]",
        link:
          "text-[#0E4DA4] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-10 rounded-lg px-7",
        icon: "h-9 w-9 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
