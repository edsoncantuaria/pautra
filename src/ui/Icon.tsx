import arrowLeft from 'bootstrap-icons/icons/arrow-left.svg?raw';
import bell from 'bootstrap-icons/icons/bell.svg?raw';
import boxArrowRight from 'bootstrap-icons/icons/box-arrow-right.svg?raw';
import boxArrowUpRight from 'bootstrap-icons/icons/box-arrow-up-right.svg?raw';
import calendar from 'bootstrap-icons/icons/calendar3.svg?raw';
import check from 'bootstrap-icons/icons/check2.svg?raw';
import chevronDown from 'bootstrap-icons/icons/chevron-down.svg?raw';
import chevronLeft from 'bootstrap-icons/icons/chevron-left.svg?raw';
import chevronRight from 'bootstrap-icons/icons/chevron-right.svg?raw';
import clock from 'bootstrap-icons/icons/clock.svg?raw';
import dash from 'bootstrap-icons/icons/dash-lg.svg?raw';
import grip from 'bootstrap-icons/icons/grip-vertical.svg?raw';
import info from 'bootstrap-icons/icons/info-circle.svg?raw';
import sidebarInset from 'bootstrap-icons/icons/layout-sidebar-inset.svg?raw';
import sidebar from 'bootstrap-icons/icons/layout-sidebar.svg?raw';
import mesa from 'bootstrap-icons/icons/layout-text-window-reverse.svg?raw';
import pencil from 'bootstrap-icons/icons/pencil-square.svg?raw';
import plus from 'bootstrap-icons/icons/plus-lg.svg?raw';
import rss from 'bootstrap-icons/icons/rss.svg?raw';
import search from 'bootstrap-icons/icons/search.svg?raw';
import send from 'bootstrap-icons/icons/send.svg?raw';
import sliders from 'bootstrap-icons/icons/sliders.svg?raw';
import dots from 'bootstrap-icons/icons/three-dots.svg?raw';
import xCircle from 'bootstrap-icons/icons/x-circle.svg?raw';
import close from 'bootstrap-icons/icons/x-lg.svg?raw';

/** Bootstrap Icons (MIT, licença em /licenses): só os desenhos usados entram no pacote. */
const ICONS = {
  'arrow-left': arrowLeft,
  bell,
  'box-arrow-right': boxArrowRight,
  'box-arrow-up-right': boxArrowUpRight,
  calendar3: calendar,
  check2: check,
  'chevron-down': chevronDown,
  'chevron-left': chevronLeft,
  'chevron-right': chevronRight,
  clock,
  'dash-lg': dash,
  'grip-vertical': grip,
  'info-circle': info,
  'layout-sidebar-inset': sidebarInset,
  'layout-sidebar': sidebar,
  'layout-text-window-reverse': mesa,
  'pencil-square': pencil,
  'plus-lg': plus,
  rss,
  search,
  send,
  sliders,
  'three-dots': dots,
  'x-circle': xCircle,
  'x-lg': close,
};

export type IconName = keyof typeof ICONS;

const inner = (svg: string): string => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));

export function Icon({ name, size = 16, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={`ico ${className}`.trim()} width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: inner(ICONS[name]) }} />
  );
}
