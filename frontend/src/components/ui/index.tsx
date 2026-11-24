'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Plus, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useRef, type ReactNode, type ComponentProps } from 'react';
import { useApp } from '../../shell/app-shell/app-provider';
export function ValidatedForm(props: ComponentProps<'form'>) {
  return (
    <form
      {...props}
      onInvalidCapture={(event) => {
        const field = event.target;
        if (!(
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        ))
          return;
        const validity = field.validity;
        field.setCustomValidity(
          validity.valueMissing
            ? 'Vui lòng điền thông tin này.'
            : validity.typeMismatch
              ? 'Vui lòng nhập đúng định dạng, ví dụ ban@example.com cho email.'
              : validity.tooShort
                ? 'Nội dung chưa đủ số ký tự yêu cầu.'
                : validity.tooLong
                  ? 'Nội dung vượt quá số ký tự cho phép.'
                  : validity.rangeUnderflow || validity.rangeOverflow
                    ? 'Giá trị nằm ngoài khoảng cho phép.'
                    : validity.patternMismatch
                      ? 'Vui lòng nhập nội dung hợp lệ, không chỉ gồm khoảng trắng.'
                      : 'Vui lòng kiểm tra lại giá trị đã nhập.',
        );
      }}
      onInputCapture={(event) => {
        const field = event.target;
        if (
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        )
          field.setCustomValidity('');
      }}
    />
  );
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  pending = false,
  footer,
  headerExtra,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  pending?: boolean;
  footer?: ReactNode;
  headerExtra?: ReactNode;
}) {
  const returnFocus = useRef<HTMLElement | null>(null);
  const { error, busy } = useApp();
  const saving = pending || busy;
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!saving) onOpenChange(value);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className={`dialog-content${footer ? ' dialog-with-footer' : ''}`}
          aria-busy={saving}
          onOpenAutoFocus={(event) => {
            returnFocus.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
            event.preventDefault();
            const container = event.target;
            if (container instanceof HTMLElement) {
              const field = container.querySelector<HTMLElement>(
                'input:not([disabled]), textarea:not([disabled]), select:not([disabled])',
              );
              (
                field ??
                container.querySelector<HTMLElement>(
                  'button:not([disabled])',
                ) ??
                container
              ).focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target = returnFocus.current;
            if (target?.isConnected && target !== document.body) target.focus();
            else document.getElementById('main')?.focus();
          }}
        >
          <div className={footer ? 'dialog-fixed-header' : undefined}>
            <Dialog.Title className="dialog-title">{title}</Dialog.Title>
            <Dialog.Description className="muted dialog-description">
              {description}
            </Dialog.Description>
            {headerExtra}
          </div>
          <Dialog.Close
            className="icon-button dialog-close"
            aria-label="Đóng"
            disabled={saving}
          >
            <X size={20} />
          </Dialog.Close>
          <div className={footer ? 'dialog-scroll-body' : undefined}>
            {children}
            {saving && (
              <p className="field-help" role="status">
                Đang lưu thay đổi…
              </p>
            )}
            {error && (
              <p className="form-error dialog-api-error" role="alert">
                {error}
              </p>
            )}
          </div>
          {footer && <div className="dialog-fixed-footer">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
      </div>
      {action}
    </div>
  );
}
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`empty-state${className ? ` ${className}` : ''}`}>
      <div className="empty-icon">{icon}</div>
      <h2>{title}</h2>
      <p className="muted">{description}</p>
      {action}
    </div>
  );
}
export function AddButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="button primary" onClick={onClick}>
      <Plus size={18} />
      {children}
    </button>
  );
}
export function MoreLink({
  href,
  children,
  light = false,
  className,
}: {
  href: string;
  children: ReactNode;
  light?: boolean;
  className?: string;
}) {
  const classes = [
    'text-link',
    light ? 'text-link-light' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Link className={classes} href={href}>
      {children}
      <ArrowUpRight size={15} />
    </Link>
  );
}
