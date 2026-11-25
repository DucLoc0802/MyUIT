'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { UsersRound, X } from 'lucide-react';
import { useRef, type RefObject } from 'react';
import { AuthorIntroduction } from './author-introduction';

export function AuthorDialog({
  open,
  onOpenChange,
  trigger,
  fallbackTrigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: RefObject<HTMLElement | null>;
  fallbackTrigger?: RefObject<HTMLElement | null>;
}) {
  const close = useRef<HTMLButtonElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay author-overlay" />
        <Dialog.Content
          className="dialog-content author-dialog"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            close.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            const target = [trigger.current, fallbackTrigger?.current].find(
              (element) =>
                element?.isConnected &&
                element.getClientRects().length &&
                !element.closest('[inert]'),
            );
            if (!target) return;
            event.preventDefault();
            target.focus();
          }}
        >
          <Dialog.Title className="dialog-title">
            <UsersRound size={22} aria-hidden="true" /> Giới thiệu tác giả
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            Thông tin và liên hệ với nhóm phát triển MyUIT.
          </Dialog.Description>
          <Dialog.Close
            ref={close}
            className="icon-button dialog-close"
            aria-label="Đóng giới thiệu tác giả"
          >
            <X size={20} aria-hidden="true" />
          </Dialog.Close>
          <AuthorIntroduction />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
