import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconFiles = (p: P) => base({ ...p, children: (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></>) });
export const IconSearch = (p: P) => base({ ...p, children: (<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>) });
export const IconGraph = (p: P) => base({ ...p, children: (<><circle cx="6" cy="6" r="2.6" /><circle cx="18" cy="8" r="2.6" /><circle cx="9" cy="18" r="2.6" /><circle cx="19" cy="18" r="2.2" /><path d="M8.3 7.2 15.5 7.8M7.2 8.4l1.2 7M16.6 10.2l1.6 5.6M11.4 17.2l5.4.6" /></>) });
export const IconCalendar = (p: P) => base({ ...p, children: (<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>) });
export const IconCanvas = (p: P) => base({ ...p, children: (<><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>) });
export const IconTemplate = (p: P) => base({ ...p, children: (<><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></>) });
export const IconSettings = (p: P) => base({ ...p, children: (<><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.24.6.86 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" /></>) });
export const IconPlus = (p: P) => base({ ...p, children: (<><path d="M12 5v14M5 12h14" /></>) });
export const IconFolder = (p: P) => base({ ...p, children: (<><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>) });
export const IconFolderPlus = (p: P) => base({ ...p, children: (<><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M12 11v6M9 14h6" /></>) });
export const IconFilePlus = (p: P) => base({ ...p, children: (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M12 12v6M9 15h6" /></>) });
export const IconChevronRight = (p: P) => base({ ...p, children: (<path d="m9 6 6 6-6 6" />) });
export const IconChevronDown = (p: P) => base({ ...p, children: (<path d="m6 9 6 6 6-6" />) });
export const IconChevronLeft = (p: P) => base({ ...p, children: (<path d="m15 6-6 6 6 6" />) });
export const IconX = (p: P) => base({ ...p, children: (<><path d="M18 6 6 18M6 6l12 12" /></>) });
export const IconTrash = (p: P) => base({ ...p, children: (<><path d="M4 7h16M9 7V4h6v3M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M10 11v6M14 11v6" /></>) });
export const IconLink = (p: P) => base({ ...p, children: (<><path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>) });
export const IconTag = (p: P) => base({ ...p, children: (<><path d="M12 2H2v10l9.3 9.3a1 1 0 0 0 1.4 0l8.6-8.6a1 1 0 0 0 0-1.4z" /><circle cx="7" cy="7" r="1.4" fill="currentColor" stroke="none" /></>) });
export const IconBacklink = (p: P) => base({ ...p, children: (<><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>) });
export const IconOutline = (p: P) => base({ ...p, children: (<><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" strokeWidth={2.6} /></>) });
export const IconHealth = (p: P) => base({ ...p, children: (<><path d="M3 12h4l2.5-6 4 12L16 12h5" /></>) });
export const IconFlame = (p: P) => base({ ...p, children: (<path d="M12 22c4.4 0 7-2.8 7-6.5 0-3-2-5.5-3.5-7C14 6.8 13 5 13 2c-3 2-5 4.6-5 7-1-.5-1.8-1.3-2.3-2.5C5.2 8 5 9.7 5 11.5 5 17 7.6 22 12 22z" />) });
export const IconEye = (p: P) => base({ ...p, children: (<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></>) });
export const IconEdit = (p: P) => base({ ...p, children: (<><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" /></>) });
export const IconPanelRight = (p: P) => base({ ...p, children: (<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M15 4v16" /></>) });
export const IconPanelLeft = (p: P) => base({ ...p, children: (<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></>) });
export const IconDots = (p: P) => base({ ...p, children: (<><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" /></>) });
export const IconHelp = (p: P) => base({ ...p, children: (<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3A2.6 2.6 0 1 1 12 12.5V14" /><path d="M12 17.2h.01" strokeWidth={2.6} /></>) });
export const IconZap = (p: P) => base({ ...p, children: (<path d="M13 2 4 14h6l-1 8 9-12h-6z" />) });
export const IconLogout = (p: P) => base({ ...p, children: (<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>) });
export const IconVault = (p: P) => base({ ...p, children: (<><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></>) });
export const IconCheck = (p: P) => base({ ...p, children: (<path d="M20 6 9 17l-5-5" />) });
export const IconAlert = (p: P) => base({ ...p, children: (<><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" strokeWidth={2.4} /></>) });
export const IconMove = (p: P) => base({ ...p, children: (<><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20" /></>) });
export const IconZoomIn = (p: P) => base({ ...p, children: (<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5M11 8v6M8 11h6" /></>) });
export const IconZoomOut = (p: P) => base({ ...p, children: (<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5M8 11h6" /></>) });
export const IconFocus = (p: P) => base({ ...p, children: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>) });
export const IconHistory = (p: P) => base({ ...p, children: (<><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3.5 2" /></>) });
