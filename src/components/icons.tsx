import { HugeiconsIcon, type HugeiconsProps, type IconSvgElement } from '@hugeicons/react';
import {
  Add01Icon, ArrowLeft02Icon, InboxIcon, Calendar03Icon, Calendar04Icon, Tick02Icon, CheckmarkSquare02Icon,
  ArrowLeft01Icon, ArrowRight01Icon, Clock01Icon, Cancel01Icon, Delete02Icon, EraserIcon, Loading03Icon,
  Note01Icon, MoreHorizontalIcon, UnavailableIcon, NoteEditIcon, File01Icon, ArrowUpRight01Icon,
  PencilEdit02Icon, PinIcon, PinOffIcon, ArrowTurnBackwardIcon, Search01Icon, Settings01Icon,
  CalendarCheckIn01Icon, ViewIcon, ChevronRightIcon,
  HeartIcon as HeartData, CakeIcon as CakeData, PartyIcon as PartyData, SmileIcon as SmileData,
  SmileDizzyIcon as SmileDizzyData, File02Icon as File02Data, WorkIcon as WorkData, StarIcon as StarData,
  CircleCheckIcon as CircleCheckData, EggFriedIcon as EggFriedData, Pizza01Icon as Pizza01Data,
  RiceBowl01Icon as RiceBowl01Data, BiscuitIcon as BiscuitData, WeightScaleIcon as WeightScaleData,
} from '@hugeicons/core-free-icons';

function wrap(icon: IconSvgElement) {
  return function Icon({ size = 24, strokeWidth = 2, ...props }: Omit<HugeiconsProps, 'icon'>) {
    return <HugeiconsIcon icon={icon} size={size} strokeWidth={strokeWidth} {...props} />;
  };
}

export const Plus = wrap(Add01Icon);
export const ArrowLeft = wrap(ArrowLeft02Icon);
export const Inbox = wrap(InboxIcon);
export const CalendarDays = wrap(Calendar03Icon);
export const CalendarRange = wrap(Calendar04Icon);
export const Check = wrap(Tick02Icon);
export const SquareCheck = wrap(CheckmarkSquare02Icon);
export const ChevronLeft = wrap(ArrowLeft01Icon);
export const ArrowRight = wrap(ArrowRight01Icon);
export const Clock = wrap(Clock01Icon);
export const X = wrap(Cancel01Icon);
export const Trash2 = wrap(Delete02Icon);
export const Eraser = wrap(EraserIcon);
export const LoaderCircle = wrap(Loading03Icon);
export const StickyNote = wrap(Note01Icon);
export const Ellipsis = wrap(MoreHorizontalIcon);
export const Ban = wrap(UnavailableIcon);
export const NotebookPen = wrap(NoteEditIcon);
export const FileText = wrap(File01Icon);
export const ArrowUpRight = wrap(ArrowUpRight01Icon);
export const PencilLine = wrap(PencilEdit02Icon);
export const Pin = wrap(PinIcon);
export const PinOff = wrap(PinOffIcon);
export const RotateCcw = wrap(ArrowTurnBackwardIcon);
export const Search = wrap(Search01Icon);
export const Settings = wrap(Settings01Icon);
export const CalendarCheck = wrap(CalendarCheckIn01Icon);
export const Eye = wrap(ViewIcon);
export const ChevronRight = wrap(ChevronRightIcon);
export const HeartIcon = wrap(HeartData);
export const CakeIcon = wrap(CakeData);
export const PartyIcon = wrap(PartyData);
export const SmileIcon = wrap(SmileData);
export const SmileDizzyIcon = wrap(SmileDizzyData);
export const File02Icon = wrap(File02Data);
export const WorkIcon = wrap(WorkData);
export const StarIcon = wrap(StarData);
export const CircleCheckIcon = wrap(CircleCheckData);
export const EggFriedIcon = wrap(EggFriedData);
export const Pizza01Icon = wrap(Pizza01Data);
export const RiceBowl01Icon = wrap(RiceBowl01Data);
export const BiscuitIcon = wrap(BiscuitData);
export const WeightScaleIcon = wrap(WeightScaleData);
