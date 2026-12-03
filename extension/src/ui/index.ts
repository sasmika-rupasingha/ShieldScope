/**
 * Shared UI kit (used by Everwell, StudyMate, FlowPilot and the other web apps).
 * Components only use class names from ./styles/kit.css and colours from the app's tokens.css,
 * so each app keeps the same structure and behaviour with its own look.
 *
 * CSS order matters: import the app's tokens.css, then ./styles/kit.css, then the app's own styles.
 */

export { Icon, type IconName } from "./Icon";
export { useNow, useHashRoute, useFocusTrap } from "./hooks";
export { Field, Switch, Segmented, type FieldControlProps } from "./controls";
export { Panel, Dialog, ConfirmHost, type ConfirmRequest } from "./overlays";
export { useFormSubmit, ErrorSummary, FormFooter, EMAIL_RE, type FormErrors } from "./forms";
export { EmptyState, Toasts, Skeleton, Avatar, type Toast } from "./feedback";
export { Sidebar, MobileNav, PageHeader, type NavItem } from "./shell";
