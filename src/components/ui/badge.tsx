import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#0E4DA4]/30",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#0E4DA4] text-white hover:bg-[#0A3C82]",
        secondary:
          "border-[#DCE4F0] bg-[#EEF3FA] text-[#3B4D66]",
        destructive:
          "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]",
        outline:
          "border-[#C5D2E6] text-[#3B4D66]",
        advisor:
          "border-[#BFD6F6] bg-[#E7EFFB] text-[#0A3C82]",
        student:
          "border-[#DCE4F0] bg-[#EEF3FA] text-[#3B4D66]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
