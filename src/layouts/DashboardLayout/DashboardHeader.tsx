import { DocumentNotifications } from "@/components/documents/DocumentNotifications";
import { Menu } from "@/components/icons/hugeicons";
import { Button } from "@/components/ui/button";

interface DashboardHeaderProps {
  onOpenMobile: () => void;
  title?: string;
}

export function DashboardHeader({ onOpenMobile, title }: DashboardHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-[var(--border-card)] bg-white px-4 sm:px-6">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onOpenMobile}
        className="h-10 w-10 text-[var(--ink-muted-hero)] hover:bg-[var(--surface-mist)] md:hidden"
        aria-label="Mở thanh điều hướng"
      >
        <Menu className="h-5 w-5" />
      </Button>
      <h1 className="truncate font-display text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink-950)]">
        {title || "Bảng điều khiển"}
      </h1>
      <DocumentNotifications />
    </header>
  );
}
