import { forwardRef, type SVGProps } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Activity01Icon,
  Add01Icon,
  AiChat02Icon,
  Alert02Icon,
  AlertCircleIcon,
  Archive02Icon,
  ArrowDown01Icon,
  ArrowDown02Icon,
  ArrowExpand01Icon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp02Icon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  Building03Icon,
  Calendar03Icon,
  Call02Icon,
  Camera01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Copy01Icon,
  DashboardSquare01Icon,
  Delete02Icon,
  Download04Icon,
  DragDropVerticalIcon,
  Edit02Icon,
  Eraser01Icon,
  File02Icon,
  FileEditIcon,
  FileSearchIcon,
  FileSyncIcon,
  FilterHorizontalIcon,
  Folder01Icon,
  FolderAddIcon,
  FolderOpenIcon,
  FolderRemoveIcon,
  Gps01Icon,
  Layers01Icon,
  LinkSquare02Icon,
  Loading03Icon,
  Location01Icon,
  Logout03Icon,
  Mail01Icon,
  Menu01Icon,
  Message02Icon,
  MessageUser01Icon,
  MoreHorizontalIcon,
  Notification02Icon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PauseCircleIcon,
  PencilEdit02Icon,
  RefreshIcon,
  RotateLeft01Icon,
  RotateRight01Icon,
  Search01Icon,
  SearchAddIcon,
  SearchMinusIcon,
  SecurityCheckIcon,
  SecurityWarningIcon,
  SentIcon,
  ShutDownIcon,
  SparklesIcon,
  SquareLock01Icon,
  SquareLock02Icon,
  SquareUnlock02Icon,
  Tag01Icon,
  Tick02Icon,
  TickDouble02Icon,
  UnavailableIcon,
  Upload04Icon,
  UserAdd01Icon,
  UserCheck01Icon,
  UserGroupIcon,
  UserIcon,
  ViewIcon,
  ViewOffSlashIcon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons";

export interface AppIconProps extends Omit<SVGProps<SVGSVGElement>, "ref"> {
  size?: number | string;
  strokeWidth?: number;
  absoluteStrokeWidth?: boolean;
}

function createHugeIcon(displayName: string, icon: IconSvgElement) {
  const Component = forwardRef<SVGSVGElement, AppIconProps>(
    ({ strokeWidth, className, ...props }, ref) => {
      const resolvedStrokeWidth =
        strokeWidth ?? (className?.includes("stroke-[2.5]") ? 2.2 : 1.75);
      return (
        <HugeiconsIcon
          ref={ref}
          icon={icon}
          strokeWidth={resolvedStrokeWidth}
          className={className}
          {...props}
        />
      );
    }
  );
  Component.displayName = displayName;
  return Component;
}

export const Activity = createHugeIcon("Activity", Activity01Icon);
export const AlertCircle = createHugeIcon("AlertCircle", AlertCircleIcon);
export const AlertTriangle = createHugeIcon("AlertTriangle", Alert02Icon);
export const Archive = createHugeIcon("Archive", Archive02Icon);
export const ArrowDown = createHugeIcon("ArrowDown", ArrowDown02Icon);
export const ArrowLeft = createHugeIcon("ArrowLeft", ArrowLeft02Icon);
export const ArrowRight = createHugeIcon("ArrowRight", ArrowRight02Icon);
export const ArrowUp = createHugeIcon("ArrowUp", ArrowUp02Icon);
export const ArrowUpRight = createHugeIcon("ArrowUpRight", ArrowUpRight01Icon);
export const Ban = createHugeIcon("Ban", UnavailableIcon);
export const BookOpen = createHugeIcon("BookOpen", BookOpen01Icon);
export const Bell = createHugeIcon("Bell", Notification02Icon);
export const Bot = createHugeIcon("Bot", AiChat02Icon);
export const Building = createHugeIcon("Building", Building03Icon);
export const Calendar = createHugeIcon("Calendar", Calendar03Icon);
export const Camera = createHugeIcon("Camera", Camera01Icon);
export const Check = createHugeIcon("Check", Tick02Icon);
export const CheckCheck = createHugeIcon("CheckCheck", TickDouble02Icon);
export const CheckCircle2 = createHugeIcon("CheckCircle2", CheckmarkCircle02Icon);
export const ChevronDown = createHugeIcon("ChevronDown", ArrowDown01Icon);
export const ChevronLeft = createHugeIcon("ChevronLeft", ArrowLeft01Icon);
export const ChevronRight = createHugeIcon("ChevronRight", ArrowRight01Icon);
export const Clock = createHugeIcon("Clock", Clock01Icon);
export const Copy = createHugeIcon("Copy", Copy01Icon);
export const Crosshair = createHugeIcon("Crosshair", Gps01Icon);
export const Download = createHugeIcon("Download", Download04Icon);
export const Edit2 = createHugeIcon("Edit2", PencilEdit02Icon);
export const Edit3 = createHugeIcon("Edit3", Edit02Icon);
export const Eraser = createHugeIcon("Eraser", Eraser01Icon);
export const ExternalLink = createHugeIcon("ExternalLink", LinkSquare02Icon);
export const Eye = createHugeIcon("Eye", ViewIcon);
export const EyeOff = createHugeIcon("EyeOff", ViewOffSlashIcon);
export const FileClock = createHugeIcon("FileClock", FileSyncIcon);
export const FileEdit = createHugeIcon("FileEdit", FileEditIcon);
export const FileSearch = createHugeIcon("FileSearch", FileSearchIcon);
export const FileText = createHugeIcon("FileText", File02Icon);
export const Filter = createHugeIcon("Filter", FilterHorizontalIcon);
export const Folder = createHugeIcon("Folder", Folder01Icon);
export const FolderMinus = createHugeIcon("FolderMinus", FolderRemoveIcon);
export const FolderOpen = createHugeIcon("FolderOpen", FolderOpenIcon);
export const FolderPlus = createHugeIcon("FolderPlus", FolderAddIcon);
export const GripVertical = createHugeIcon("GripVertical", DragDropVerticalIcon);
export const Layers = createHugeIcon("Layers", Layers01Icon);
export const LayoutDashboard = createHugeIcon("LayoutDashboard", DashboardSquare01Icon);
export const Loader2 = createHugeIcon("Loader2", Loading03Icon);
export const Lock = createHugeIcon("Lock", SquareLock02Icon);
export const LockKeyhole = createHugeIcon("LockKeyhole", SquareLock01Icon);
export const LogOut = createHugeIcon("LogOut", Logout03Icon);
export const Mail = createHugeIcon("Mail", Mail01Icon);
export const MapPin = createHugeIcon("MapPin", Location01Icon);
export const Maximize2 = createHugeIcon("Maximize2", ArrowExpand01Icon);
export const Menu = createHugeIcon("Menu", Menu01Icon);
export const MessageSquare = createHugeIcon("MessageSquare", Message02Icon);
export const MessageUser = createHugeIcon("MessageUser", MessageUser01Icon);
export const MoreHorizontal = createHugeIcon("MoreHorizontal", MoreHorizontalIcon);
export const PanelLeft = createHugeIcon("PanelLeft", PanelLeftIcon);
export const PanelLeftClose = createHugeIcon("PanelLeftClose", PanelLeftCloseIcon);
export const PanelRight = createHugeIcon("PanelRight", PanelRightIcon);
export const PauseCircle = createHugeIcon("PauseCircle", PauseCircleIcon);
export const Phone = createHugeIcon("Phone", Call02Icon);
export const Plus = createHugeIcon("Plus", Add01Icon);
export const Power = createHugeIcon("Power", ShutDownIcon);
export const RefreshCw = createHugeIcon("RefreshCw", RefreshIcon);
export const RotateCcw = createHugeIcon("RotateCcw", RotateLeft01Icon);
export const RotateCw = createHugeIcon("RotateCw", RotateRight01Icon);
export const Search = createHugeIcon("Search", Search01Icon);
export const Send = createHugeIcon("Send", SentIcon);
export const ShieldAlert = createHugeIcon("ShieldAlert", SecurityWarningIcon);
export const ShieldCheck = createHugeIcon("ShieldCheck", SecurityCheckIcon);
export const Sparkles = createHugeIcon("Sparkles", SparklesIcon);
export const Tag = createHugeIcon("Tag", Tag01Icon);
export const Trash2 = createHugeIcon("Trash2", Delete02Icon);
export const Unlock = createHugeIcon("Unlock", SquareUnlock02Icon);
export const Upload = createHugeIcon("Upload", Upload04Icon);
export const User = createHugeIcon("User", UserIcon);
export const UserCheck = createHugeIcon("UserCheck", UserCheck01Icon);
export const UserPlus = createHugeIcon("UserPlus", UserAdd01Icon);
export const Users = createHugeIcon("Users", UserGroupIcon);
export const WifiOff = createHugeIcon("WifiOff", WifiDisconnected01Icon);
export const X = createHugeIcon("X", Cancel01Icon);
export const XCircle = createHugeIcon("XCircle", CancelCircleIcon);
export const ZoomIn = createHugeIcon("ZoomIn", SearchAddIcon);
export const ZoomOut = createHugeIcon("ZoomOut", SearchMinusIcon);
